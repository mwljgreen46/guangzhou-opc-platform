/**
 * 模型平台集成 - usage 回调
 */
const router = require('express').Router();
const { prisma, success, fail } = require('../../common/utils');

// POST /api/integrations/model-platform/usage-callback
router.post('/model-platform/usage-callback', async (req, res) => {
  try {
    const { requestId, traceId, invokeType, targetKey, userId, organizationId, usage, status, finishedAt } = req.body;

    if (!requestId) return fail(res, 400, 'VALID_400', 'requestId不能为空');

    // 按requestId找到对应记录
    const existing = await prisma.modelUsageRecord.findUnique({ where: { requestId } });
    if (!existing) {
      // 不存在时创建
      await prisma.modelUsageRecord.create({
        data: {
          requestId,
          traceId: traceId || '',
          userId: userId || 'unknown',
          organizationId,
          invokeType: invokeType || 'MODEL',
          targetKey: targetKey || '',
          inputTokens: usage?.inputTokens || 0,
          outputTokens: usage?.outputTokens || 0,
          totalTokens: usage?.totalTokens || 0,
          status: status || 'SUCCESS',
        },
      });
    } else if (existing.status === 'PENDING') {
      // 异步修正
      await prisma.modelUsageRecord.update({
        where: { requestId },
        data: {
          inputTokens: usage?.inputTokens || existing.inputTokens,
          outputTokens: usage?.outputTokens || existing.outputTokens,
          totalTokens: usage?.totalTokens || existing.totalTokens,
          status: status || 'SUCCESS',
        },
      });
    }

    return success(res, { received: true, requestId });
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

module.exports = router;
