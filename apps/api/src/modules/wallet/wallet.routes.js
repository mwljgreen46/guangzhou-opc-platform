/**
 * 钱包模块
 */
const router = require('express').Router();
const { prisma, success, fail, authenticate } = require('../../common/utils');

// GET /api/wallet/me - 我的钱包摘要
router.get('/me', authenticate, async (req, res) => {
  try {
    // 获取用户所属企业
    const membership = await prisma.membership.findFirst({
      where: { userId: req.user.userId },
      include: { organization: true },
    });

    if (!membership) {
      return success(res, { availableTokens: 0, frozenTokens: 0, expiringTokens: 0, hasWallet: false });
    }

    const wallet = await prisma.walletAccount.findFirst({
      where: { ownerType: 'ORG', ownerId: membership.organizationId },
    });

    if (!wallet) {
      return success(res, { availableTokens: 0, frozenTokens: 0, expiringTokens: 0, hasWallet: false });
    }

    return success(res, {
      id: wallet.id,
      availableTokens: wallet.availableTokens.toString(),
      frozenTokens: wallet.frozenTokens.toString(),
      expiringTokens: wallet.expiringTokens.toString(),
      hasWallet: true,
      organizationId: membership.organizationId,
      orgName: membership.organization.name,
    });
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// GET /api/wallet/ledger - 账本流水
router.get('/ledger', authenticate, async (req, res) => {
  try {
    const { page = 1, pageSize = 20, bizType } = req.query;
    const membership = await prisma.membership.findFirst({ where: { userId: req.user.userId } });
    if (!membership) return success(res, [], { page: 1, pageSize: 20, total: 0 });

    const wallet = await prisma.walletAccount.findFirst({
      where: { ownerType: 'ORG', ownerId: membership.organizationId },
    });
    if (!wallet) return success(res, [], { page: 1, pageSize: 20, total: 0 });

    const where = { walletAccountId: wallet.id };
    if (bizType) where.bizType = bizType;

    const [total, items] = await Promise.all([
      prisma.walletLedger.count({ where }),
      prisma.walletLedger.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (Number(page) - 1) * Number(pageSize),
        take: Number(pageSize),
      }),
    ]);

    return success(res, items.map(i => ({ ...i, amount: i.amount.toString() })), {
      page: Number(page), pageSize: Number(pageSize), total,
    });
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

module.exports = router;
