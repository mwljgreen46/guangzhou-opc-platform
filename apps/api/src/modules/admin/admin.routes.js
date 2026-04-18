/**
 * 运营端管理路由（申请审核、权益发放、工单管理、政策配置）
 */
const router = require('express').Router();
const { prisma, success, fail, authenticate } = require('../../common/utils');

// ===== 申请管理 =====

// GET /api/admin/applications - 申请列表
router.get('/applications', authenticate, async (req, res) => {
  try {
    const { page = 1, pageSize = 20, status, districtId, parkId } = req.query;
    const where = {};
    if (status) where.status = status;
    if (districtId) where.districtId = districtId;
    if (parkId) where.parkId = parkId;

    const [total, items] = await Promise.all([
      prisma.opcApplication.count({ where }),
      prisma.opcApplication.findMany({
        where,
        include: {
          applicant: { select: { displayName: true, mobile: true } },
          district: true,
          park: true,
        },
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

// POST /api/admin/applications/:id/approve - 审批通过
router.post('/applications/:id/approve', authenticate, async (req, res) => {
  try {
    const { comment } = req.body;
    const app = await prisma.opcApplication.findUnique({
      where: { id: req.params.id },
      include: { applicant: true },
    });
    if (!app) return fail(res, 404, 'APP_404', '申请不存在');
    if (app.status !== 'SUBMITTED') return fail(res, 409, 'APP_409', '只能审批待审核状态的申请');

    // 创建组织
    const org = await prisma.organization.create({
      data: {
        districtId: app.districtId,
        parkId: app.parkId,
        name: app.organizationName,
        industryTag: app.needTags?.[0] || null,
        stage: '初创期',
        status: 'ACTIVE',
      },
    });

    // 建立成员关系
    await prisma.membership.create({
      data: { userId: app.applicantUserId, organizationId: org.id, role: 'ORG_ADMIN' },
    });

    // 创建钱包账户
    const wallet = await prisma.walletAccount.create({
      data: {
        ownerType: 'ORG',
        ownerId: org.id,
        districtId: app.districtId,
        parkId: app.parkId,
        availableTokens: 0n,
      },
    });

    // 自动匹配政策包并发放初始权益
    const policy = await prisma.policyPackage.findFirst({
      where: {
        districtId: app.districtId,
        status: 'ACTIVE',
        OR: [{ parkId: app.parkId }, { parkId: null }],
      },
    });

    let grantedTokens = 0;
    if (policy?.benefitJson?.tokens) {
      grantedTokens = policy.benefitJson.tokens;
      await prisma.walletAccount.update({
        where: { id: wallet.id },
        data: { availableTokens: BigInt(grantedTokens) },
      });
      await prisma.walletLedger.create({
        data: {
          walletAccountId: wallet.id,
          bizType: 'GRANT',
          amount: BigInt(grantedTokens),
          sourceType: 'POLICY',
          sourceId: policy.id,
          remark: `${policy.name}-入驻自动发放`,
          operatorUserId: req.user.userId,
        },
      });
    }

    // 更新申请状态
    await prisma.opcApplication.update({
      where: { id: req.params.id },
      data: {
        status: 'APPROVED',
        organizationId: org.id,
        reviewComment: comment || '审批通过',
        reviewerUserId: req.user.userId,
        reviewedAt: new Date(),
      },
    });

    // 审计日志
    await prisma.auditLog.create({
      data: {
        userId: req.user.userId,
        action: 'APPROVE_APPLICATION',
        resource: 'opc_application',
        resourceId: req.params.id,
        detail: { orgId: org.id, grantedTokens, policyId: policy?.id },
      },
    });

    return success(res, {
      message: '审批通过，已自动开通园区工作台',
      organizationId: org.id,
      walletId: wallet.id,
      grantedTokens,
      matchedPolicy: policy?.name,
    });
  } catch (e) {
    console.error(e);
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// POST /api/admin/applications/:id/reject - 驳回
router.post('/applications/:id/reject', authenticate, async (req, res) => {
  try {
    const { comment } = req.body;
    if (!comment) return fail(res, 400, 'VALID_400', '驳回原因不能为空');

    const app = await prisma.opcApplication.findUnique({ where: { id: req.params.id } });
    if (!app) return fail(res, 404, 'APP_404', '申请不存在');
    if (app.status !== 'SUBMITTED') return fail(res, 409, 'APP_409', '只能驳回待审核状态的申请');

    await prisma.opcApplication.update({
      where: { id: req.params.id },
      data: {
        status: 'REJECTED',
        reviewComment: comment,
        reviewerUserId: req.user.userId,
        reviewedAt: new Date(),
      },
    });

    return success(res, { message: '已驳回申请' });
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// ===== 权益发放 =====

// POST /api/admin/wallet/grants - 发放Token
router.post('/wallet/grants', authenticate, async (req, res) => {
  try {
    const { organizationId, amount, remark, expiresAt } = req.body;
    if (!organizationId || !amount) return fail(res, 400, 'VALID_400', '企业ID和发放金额不能为空');
    if (amount <= 0) return fail(res, 400, 'VALID_400', '发放金额必须大于0');

    // 查找或创建钱包
    let wallet = await prisma.walletAccount.findFirst({
      where: { ownerType: 'ORG', ownerId: organizationId },
    });
    if (!wallet) {
      const org = await prisma.organization.findUnique({ where: { id: organizationId } });
      if (!org) return fail(res, 404, 'APP_404', '企业不存在');
      wallet = await prisma.walletAccount.create({
        data: {
          ownerType: 'ORG',
          ownerId: organizationId,
          districtId: org.districtId,
          parkId: org.parkId,
          availableTokens: 0n,
        },
      });
    }

    await prisma.walletAccount.update({
      where: { id: wallet.id },
      data: { availableTokens: { increment: BigInt(amount) } },
    });

    const ledger = await prisma.walletLedger.create({
      data: {
        walletAccountId: wallet.id,
        bizType: 'GRANT',
        amount: BigInt(amount),
        sourceType: 'MANUAL',
        expiresAt: expiresAt ? new Date(expiresAt) : null,
        remark: remark || '运营人员手动发放',
        operatorUserId: req.user.userId,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user.userId,
        action: 'GRANT_TOKENS',
        resource: 'wallet_account',
        resourceId: wallet.id,
        detail: { amount, organizationId, remark },
      },
    });

    return success(res, {
      message: `成功发放 ${amount} Token`,
      walletId: wallet.id,
      ledgerId: ledger.id,
      newBalance: (wallet.availableTokens + BigInt(amount)).toString(),
    });
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// GET /api/admin/wallet/accounts - 账户列表
router.get('/wallet/accounts', authenticate, async (req, res) => {
  try {
    const { page = 1, pageSize = 20, districtId } = req.query;
    const where = { ownerType: 'ORG' };
    if (districtId) where.districtId = districtId;

    const [total, items] = await Promise.all([
      prisma.walletAccount.count({ where }),
      prisma.walletAccount.findMany({
        where,
        include: { org: { select: { name: true, districtId: true, parkId: true } } },
        orderBy: { updatedAt: 'desc' },
        skip: (Number(page) - 1) * Number(pageSize),
        take: Number(pageSize),
      }),
    ]);

    return success(res, items.map(w => ({
      ...w,
      availableTokens: w.availableTokens.toString(),
      frozenTokens: w.frozenTokens.toString(),
      expiringTokens: w.expiringTokens.toString(),
    })), { page: Number(page), pageSize: Number(pageSize), total });
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// ===== 工单管理 =====

// GET /api/admin/tickets - 工单列表
router.get('/tickets', authenticate, async (req, res) => {
  try {
    const { page = 1, pageSize = 20, status, priority } = req.query;
    const where = {};
    if (status) where.status = status;
    if (priority) where.priority = priority;

    const [total, items] = await Promise.all([
      prisma.serviceTicket.count({ where }),
      prisma.serviceTicket.findMany({
        where,
        include: {
          serviceItem: true,
          submitter: { select: { displayName: true, mobile: true } },
          assignee: { select: { displayName: true } },
          organization: { select: { name: true } },
          comments: { orderBy: { createdAt: 'asc' } },
        },
        orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
        skip: (Number(page) - 1) * Number(pageSize),
        take: Number(pageSize),
      }),
    ]);

    return success(res, items, { page: Number(page), pageSize: Number(pageSize), total });
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// POST /api/admin/tickets/:id/assign - 分派工单
router.post('/tickets/:id/assign', authenticate, async (req, res) => {
  try {
    const { assigneeUserId, comment } = req.body;
    const ticket = await prisma.serviceTicket.findUnique({ where: { id: req.params.id } });
    if (!ticket) return fail(res, 404, 'APP_404', '工单不存在');

    const updated = await prisma.serviceTicket.update({
      where: { id: req.params.id },
      data: {
        assigneeUserId,
        status: 'ASSIGNED',
      },
    });

    if (comment) {
      await prisma.ticketComment.create({
        data: { ticketId: ticket.id, userId: req.user.userId, content: `[分派] ${comment}` },
      });
    }

    return success(res, updated);
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// POST /api/admin/tickets/:id/process - 更新工单状态
router.post('/tickets/:id/process', authenticate, async (req, res) => {
  try {
    const { status, comment } = req.body;
    const validStatuses = ['PROCESSING', 'PENDING_INFO', 'CLOSED'];
    if (!validStatuses.includes(status)) return fail(res, 400, 'VALID_400', '无效的工单状态');

    const ticket = await prisma.serviceTicket.findUnique({ where: { id: req.params.id } });
    if (!ticket) return fail(res, 404, 'APP_404', '工单不存在');

    await prisma.serviceTicket.update({
      where: { id: req.params.id },
      data: { status, closeComment: status === 'CLOSED' ? (comment || '处理完成') : ticket.closeComment },
    });

    if (comment) {
      await prisma.ticketComment.create({
        data: { ticketId: ticket.id, userId: req.user.userId, content: `[${status}] ${comment}` },
      });
    }

    return success(res, { message: `工单状态已更新为 ${status}` });
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// ===== 政策管理 =====

// POST /api/admin/policies - 创建政策包
router.post('/policies', authenticate, async (req, res) => {
  try {
    const { districtId, parkId, name, summary, benefitJson, tags, validFrom, validTo } = req.body;
    if (!districtId || !name) return fail(res, 400, 'VALID_400', '区域和政策名称不能为空');

    const policy = await prisma.policyPackage.create({
      data: {
        districtId,
        parkId: parkId || null,
        name,
        summary,
        benefitJson: benefitJson || {},
        tags: tags || [],
        validFrom: validFrom ? new Date(validFrom) : null,
        validTo: validTo ? new Date(validTo) : null,
        status: 'ACTIVE',
      },
    });
    return success(res, policy);
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// PUT /api/admin/policies/:id - 更新政策包
router.put('/policies/:id', authenticate, async (req, res) => {
  try {
    const { name, summary, benefitJson, tags, validFrom, validTo, status } = req.body;
    const policy = await prisma.policyPackage.update({
      where: { id: req.params.id },
      data: {
        name, summary, benefitJson, tags,
        validFrom: validFrom ? new Date(validFrom) : undefined,
        validTo: validTo ? new Date(validTo) : undefined,
        status,
      },
    });
    return success(res, policy);
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// GET /api/admin/organizations - 企业列表
router.get('/organizations', authenticate, async (req, res) => {
  try {
    const { page = 1, pageSize = 20, districtId, status } = req.query;
    const where = {};
    if (districtId) where.districtId = districtId;
    if (status) where.status = status;

    const [total, items] = await Promise.all([
      prisma.organization.count({ where }),
      prisma.organization.findMany({
        where,
        include: {
          district: true,
          park: true,
          memberships: { include: { user: { select: { displayName: true, mobile: true } } } },
        },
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
