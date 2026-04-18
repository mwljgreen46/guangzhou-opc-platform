/**
 * 模型/Skills 工作台模块
 */
const router = require('express').Router();
const fetch = require('node-fetch');
const { v4: uuidv4 } = require('uuid');
const { prisma, success, fail, authenticate, genTraceId, genRequestId } = require('../../common/utils');

const MP_BASE = process.env.MODEL_PLATFORM_BASE_URL || 'http://localhost:3002';
const MP_KEY = process.env.MODEL_PLATFORM_API_KEY || 'mock-api-key';

// GET /api/workbench/models - 模型目录
router.get('/models', authenticate, async (req, res) => {
  try {
    const models = await prisma.modelCatalogCache.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { name: 'asc' },
    });
    return success(res, models);
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// GET /api/workbench/skills - Skills目录
router.get('/skills', authenticate, async (req, res) => {
  try {
    const skills = await prisma.skillCatalogCache.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { name: 'asc' },
    });
    return success(res, skills);
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// POST /api/workbench/models/sync - 手动同步目录
router.post('/sync', authenticate, async (req, res) => {
  try {
    const [modelsResp, skillsResp] = await Promise.all([
      fetch(`${MP_BASE}/mp/models`, { headers: { 'X-API-Key': MP_KEY } }),
      fetch(`${MP_BASE}/mp/skills`, { headers: { 'X-API-Key': MP_KEY } }),
    ]);
    const modelsData = await modelsResp.json();
    const skillsData = await skillsResp.json();

    for (const m of modelsData.data || []) {
      await prisma.modelCatalogCache.upsert({
        where: { key: m.key },
        update: { name: m.name, description: m.description, contextWindow: m.contextWindow, pricePer1kTokens: m.pricePer1kTokens, tags: m.tags || [], status: m.status },
        create: { key: m.key, name: m.name, description: m.description, contextWindow: m.contextWindow, pricePer1kTokens: m.pricePer1kTokens, tags: m.tags || [], status: m.status },
      });
    }
    for (const s of skillsData.data || []) {
      await prisma.skillCatalogCache.upsert({
        where: { key: s.key },
        update: { name: s.name, description: s.description, inputFields: s.inputFields, isWhitelisted: s.isWhitelisted, status: s.status },
        create: { key: s.key, name: s.name, description: s.description, inputFields: s.inputFields, isWhitelisted: s.isWhitelisted, status: s.status },
      });
    }
    return success(res, { modelsCount: modelsData.data?.length, skillsCount: skillsData.data?.length });
  } catch (e) {
    return fail(res, 502, 'MP_502', `模型平台同步失败: ${e.message}`);
  }
});

// POST /api/workbench/models/:modelKey/invoke - 调用模型
router.post('/models/:modelKey/invoke', authenticate, async (req, res) => {
  try {
    const { modelKey } = req.params;
    const { prompt, conversationId, temperature = 0.7, maxTokens = 1000 } = req.body;

    if (!prompt) return fail(res, 400, 'VALID_400', 'prompt不能为空');

    // 检查模型存在
    const model = await prisma.modelCatalogCache.findUnique({ where: { key: modelKey } });
    if (!model) return fail(res, 404, 'APP_404', '模型不存在');
    if (model.status !== 'ACTIVE') return fail(res, 409, 'APP_409', '模型当前不可用');

    // 获取用户组织信息
    const membership = await prisma.membership.findFirst({
      where: { userId: req.user.userId },
      include: { organization: true },
    });

    // 检查余额
    if (membership) {
      const wallet = await prisma.walletAccount.findFirst({
        where: { ownerType: 'ORG', ownerId: membership.organizationId },
      });
      if (wallet && wallet.availableTokens < 100n) {
        return fail(res, 409, 'WALLET_409', 'Token余额不足，请联系园区运营补充权益');
      }
    }

    const traceId = genTraceId();
    const requestId = genRequestId();
    const orgId = membership?.organizationId;
    const districtId = membership?.organization?.districtId;
    const parkId = membership?.organization?.parkId;

    // 创建pending记录
    const usageRecord = await prisma.modelUsageRecord.create({
      data: {
        requestId,
        traceId,
        userId: req.user.userId,
        organizationId: orgId,
        districtId,
        parkId,
        invokeType: 'MODEL',
        targetKey: modelKey,
        status: 'PENDING',
      },
    });

    // 调用模型平台
    let mpResponse;
    try {
      const mpResp = await fetch(`${MP_BASE}/mp/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': MP_KEY,
          'X-OPC-User-Id': req.user.userId,
          'X-OPC-Org-Id': orgId || '',
          'X-OPC-District-Id': districtId || '',
          'X-OPC-Park-Id': parkId || '',
          'X-OPC-Trace-Id': traceId,
        },
        body: JSON.stringify({ prompt, model: modelKey, maxTokens, temperature }),
      });
      mpResponse = await mpResp.json();
    } catch (mpError) {
      // 更新为失败状态
      await prisma.modelUsageRecord.update({
        where: { id: usageRecord.id },
        data: { status: 'FAILED', errorMessage: mpError.message },
      });
      return fail(res, 502, 'MP_502', `模型平台调用失败: ${mpError.message}`);
    }

    if (mpResponse.status !== 'SUCCESS') {
      await prisma.modelUsageRecord.update({
        where: { id: usageRecord.id },
        data: { status: 'FAILED', errorMessage: mpResponse.error || '模型平台返回错误' },
      });
      return fail(res, 502, 'MP_502', mpResponse.error || '模型调用失败');
    }

    const usage = mpResponse.usage;

    // 更新调用记录
    await prisma.modelUsageRecord.update({
      where: { id: usageRecord.id },
      data: {
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
        totalTokens: usage.totalTokens,
        status: 'SUCCESS',
      },
    });

    // 扣减钱包
    if (membership) {
      const wallet = await prisma.walletAccount.findFirst({
        where: { ownerType: 'ORG', ownerId: membership.organizationId },
      });
      if (wallet) {
        await prisma.walletAccount.update({
          where: { id: wallet.id },
          data: { availableTokens: { decrement: BigInt(usage.totalTokens) } },
        });
        await prisma.walletLedger.create({
          data: {
            walletAccountId: wallet.id,
            bizType: 'CONSUME',
            amount: BigInt(-usage.totalTokens),
            sourceType: 'MODEL_USAGE',
            sourceId: usageRecord.id,
            traceId,
            remark: `${model.name} 调用消耗`,
          },
        });
      }
    }

    return success(res, {
      requestId,
      traceId,
      status: 'SUCCESS',
      content: mpResponse.content,
      usage,
      modelName: model.name,
    });
  } catch (e) {
    console.error(e);
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// POST /api/workbench/skills/:skillKey/run - 执行Skill
router.post('/skills/:skillKey/run', authenticate, async (req, res) => {
  try {
    const { skillKey } = req.params;
    const { inputs } = req.body;

    const skill = await prisma.skillCatalogCache.findUnique({ where: { key: skillKey } });
    if (!skill) return fail(res, 404, 'APP_404', 'Skill不存在');

    const membership = await prisma.membership.findFirst({
      where: { userId: req.user.userId },
      include: { organization: true },
    });

    const traceId = genTraceId();
    const requestId = genRequestId();
    const orgId = membership?.organizationId;
    const districtId = membership?.organization?.districtId;
    const parkId = membership?.organization?.parkId;

    const usageRecord = await prisma.modelUsageRecord.create({
      data: {
        requestId,
        traceId,
        userId: req.user.userId,
        organizationId: orgId,
        districtId,
        parkId,
        invokeType: 'SKILL',
        targetKey: skillKey,
        status: 'PENDING',
      },
    });

    let mpResponse;
    try {
      const mpResp = await fetch(`${MP_BASE}/mp/skills/${skillKey}/run`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': MP_KEY,
          'X-OPC-User-Id': req.user.userId,
          'X-OPC-Org-Id': orgId || '',
          'X-OPC-Trace-Id': traceId,
        },
        body: JSON.stringify({ inputs }),
      });
      mpResponse = await mpResp.json();
    } catch (mpError) {
      await prisma.modelUsageRecord.update({
        where: { id: usageRecord.id },
        data: { status: 'FAILED', errorMessage: mpError.message },
      });
      return fail(res, 502, 'MP_502', `Skill执行失败: ${mpError.message}`);
    }

    const usage = mpResponse.usage || { inputTokens: 200, outputTokens: 350, totalTokens: 550 };

    await prisma.modelUsageRecord.update({
      where: { id: usageRecord.id },
      data: {
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
        totalTokens: usage.totalTokens,
        status: 'SUCCESS',
      },
    });

    if (membership) {
      const wallet = await prisma.walletAccount.findFirst({
        where: { ownerType: 'ORG', ownerId: membership.organizationId },
      });
      if (wallet) {
        await prisma.walletAccount.update({
          where: { id: wallet.id },
          data: { availableTokens: { decrement: BigInt(usage.totalTokens) } },
        });
        await prisma.walletLedger.create({
          data: {
            walletAccountId: wallet.id,
            bizType: 'CONSUME',
            amount: BigInt(-usage.totalTokens),
            sourceType: 'MODEL_USAGE',
            sourceId: usageRecord.id,
            traceId,
            remark: `${skill.name} 执行消耗`,
          },
        });
      }
    }

    return success(res, {
      requestId,
      traceId,
      status: 'SUCCESS',
      result: mpResponse.result,
      usage,
      skillName: skill.name,
    });
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// GET /api/workbench/logs - 调用日志
router.get('/logs', authenticate, async (req, res) => {
  try {
    const { page = 1, pageSize = 20, invokeType } = req.query;
    const where = { userId: req.user.userId };
    if (invokeType) where.invokeType = invokeType;

    const [total, items] = await Promise.all([
      prisma.modelUsageRecord.count({ where }),
      prisma.modelUsageRecord.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (Number(page) - 1) * Number(pageSize),
        take: Number(pageSize),
      }),
    ]);

    return success(res, items, { page: Number(page), pageSize: Number(pageSize), total });
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

module.exports = router;
