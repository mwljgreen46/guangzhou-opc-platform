/**
 * 政策中心模块
 */
const router = require('express').Router();
const { prisma, success, fail, authenticate } = require('../../common/utils');

// GET /api/policies - 政策包列表
router.get('/', authenticate, async (req, res) => {
  try {
    const { districtId, parkId, page = 1, pageSize = 20 } = req.query;
    const where = { status: 'ACTIVE' };
    if (districtId) where.districtId = districtId;
    if (parkId) where.parkId = parkId;

    const [total, items] = await Promise.all([
      prisma.policyPackage.count({ where }),
      prisma.policyPackage.findMany({
        where,
        include: { district: true, park: true },
        skip: (Number(page) - 1) * Number(pageSize),
        take: Number(pageSize),
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return success(res, items, { page: Number(page), pageSize: Number(pageSize), total });
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// GET /api/policies/match - 为当前用户匹配政策
router.get('/match', authenticate, async (req, res) => {
  try {
    // 获取用户组织信息
    const membership = await prisma.membership.findFirst({
      where: { userId: req.user.userId },
      include: { organization: true },
    });

    if (!membership) {
      // 未入驻用户返回全部有效政策
      const policies = await prisma.policyPackage.findMany({
        where: { status: 'ACTIVE' },
        include: { district: true, park: true },
        take: 5,
      });
      return success(res, policies);
    }

    const org = membership.organization;
    // 按区+园区+行业标签匹配
    const policies = await prisma.policyPackage.findMany({
      where: {
        status: 'ACTIVE',
        districtId: org.districtId,
        OR: [
          { parkId: org.parkId },
          { parkId: null },
        ],
      },
      include: { district: true, park: true },
    });

    return success(res, policies);
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// GET /api/policies/:id - 政策包详情
router.get('/:id', authenticate, async (req, res) => {
  try {
    const policy = await prisma.policyPackage.findUnique({
      where: { id: req.params.id },
      include: { district: true, park: true },
    });
    if (!policy) return fail(res, 404, 'APP_404', '政策包不存在');
    return success(res, policy);
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// GET /api/districts - 区域列表（放在这里方便前端使用）
router.get('/meta/districts', authenticate, async (req, res) => {
  try {
    const districts = await prisma.district.findMany({ orderBy: { name: 'asc' } });
    return success(res, districts);
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// GET /api/parks?districtId= - 园区列表
router.get('/meta/parks', authenticate, async (req, res) => {
  try {
    const { districtId } = req.query;
    const where = districtId ? { districtId } : {};
    const parks = await prisma.park.findMany({ where, include: { district: true }, orderBy: { name: 'asc' } });
    return success(res, parks);
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

module.exports = router;
