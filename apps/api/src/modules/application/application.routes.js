/**
 * 入驻申请模块
 */
const router = require('express').Router();
const { prisma, success, fail, authenticate, getUserOrg } = require('../../common/utils');

// POST /api/applications - 提交入驻申请
router.post('/', authenticate, async (req, res) => {
  try {
    const { districtId, parkId, organizationName, projectDesc, needTags, creditCode, industryTag, stage } = req.body;
    if (!districtId || !organizationName) {
      return fail(res, 400, 'VALID_400', '区域和企业名称不能为空');
    }

    // 检查是否已有申请（已激活或待审核）
    const existing = await prisma.opcApplication.findFirst({
      where: {
        applicantUserId: req.user.userId,
        status: { in: ['SUBMITTED', 'APPROVED'] },
      },
    });
    if (existing) return fail(res, 409, 'APP_409', '您已有进行中的入驻申请');

    const application = await prisma.opcApplication.create({
      data: {
        applicantUserId: req.user.userId,
        districtId,
        parkId: parkId || null,
        organizationName,
        projectDesc,
        needTags: needTags || [],
        status: 'SUBMITTED',
        submittedAt: new Date(),
      },
      include: { district: true, park: true },
    });

    // 写审计日志
    await prisma.auditLog.create({
      data: { userId: req.user.userId, action: 'SUBMIT_APPLICATION', resource: 'opc_application', resourceId: application.id },
    });

    return success(res, application);
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// GET /api/applications/me - 我的申请列表
router.get('/me', authenticate, async (req, res) => {
  try {
    const applications = await prisma.opcApplication.findMany({
      where: { applicantUserId: req.user.userId },
      include: { district: true, park: true },
      orderBy: { createdAt: 'desc' },
    });
    return success(res, applications);
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// GET /api/applications/:id - 申请详情
router.get('/:id', authenticate, async (req, res) => {
  try {
    const app = await prisma.opcApplication.findUnique({
      where: { id: req.params.id },
      include: { district: true, park: true },
    });
    if (!app) return fail(res, 404, 'APP_404', '申请不存在');
    if (app.applicantUserId !== req.user.userId && !req.user.roles.some(r => ['PLATFORM_ADMIN', 'DISTRICT_ADMIN', 'PARK_ADMIN'].includes(r))) {
      return fail(res, 403, 'AUTH_403', '无权查看此申请');
    }
    return success(res, app);
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

module.exports = router;
