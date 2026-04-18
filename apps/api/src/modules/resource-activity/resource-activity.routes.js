/**
 * 资源预约 & 活动报名模块
 */
const router = require('express').Router();
const { prisma, success, fail, authenticate } = require('../../common/utils');

// GET /api/resources - 资源列表
router.get('/resources', authenticate, async (req, res) => {
  try {
    const { parkId, category } = req.query;
    const where = { status: 'ACTIVE' };
    if (parkId) where.parkId = parkId;
    if (category) where.category = category;

    const items = await prisma.resourceItem.findMany({
      where,
      include: { park: { include: { district: true } } },
      orderBy: { name: 'asc' },
    });
    return success(res, items);
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// POST /api/resources/:id/bookings - 创建资源预约
router.post('/resources/:id/bookings', authenticate, async (req, res) => {
  try {
    const { startTime, endTime, remark } = req.body;
    if (!startTime || !endTime) return fail(res, 400, 'VALID_400', '开始时间和结束时间不能为空');

    const resource = await prisma.resourceItem.findUnique({ where: { id: req.params.id } });
    if (!resource) return fail(res, 404, 'APP_404', '资源不存在');
    if (resource.status !== 'ACTIVE') return fail(res, 409, 'APP_409', '资源当前不可预约');

    const membership = await prisma.membership.findFirst({ where: { userId: req.user.userId } });
    if (!membership) return fail(res, 403, 'AUTH_403', '请先完成入驻才能预约资源');

    // 时间冲突检查
    const conflict = await prisma.resourceBooking.findFirst({
      where: {
        resourceId: req.params.id,
        status: 'BOOKED',
        AND: [
          { startTime: { lt: new Date(endTime) } },
          { endTime: { gt: new Date(startTime) } },
        ],
      },
    });
    if (conflict) {
      return fail(res, 409, 'APP_409', `该时间段已被预约（${conflict.startTime.toLocaleString()} ~ ${conflict.endTime.toLocaleString()}），请选择其他时间`);
    }

    const booking = await prisma.resourceBooking.create({
      data: {
        resourceId: req.params.id,
        organizationId: membership.organizationId,
        bookerUserId: req.user.userId,
        startTime: new Date(startTime),
        endTime: new Date(endTime),
        remark,
        status: 'BOOKED',
      },
      include: { resource: true },
    });

    return success(res, booking);
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// GET /api/resources/bookings/me - 我的预约
router.get('/resources/bookings/me', authenticate, async (req, res) => {
  try {
    const bookings = await prisma.resourceBooking.findMany({
      where: { bookerUserId: req.user.userId },
      include: { resource: { include: { park: true } } },
      orderBy: { startTime: 'desc' },
    });
    return success(res, bookings);
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// DELETE /api/resources/bookings/:id - 取消预约
router.delete('/resources/bookings/:id', authenticate, async (req, res) => {
  try {
    const booking = await prisma.resourceBooking.findUnique({ where: { id: req.params.id } });
    if (!booking) return fail(res, 404, 'APP_404', '预约不存在');
    if (booking.bookerUserId !== req.user.userId) return fail(res, 403, 'AUTH_403', '无权取消此预约');
    if (booking.status !== 'BOOKED') return fail(res, 409, 'APP_409', '该预约无法取消');

    await prisma.resourceBooking.update({ where: { id: req.params.id }, data: { status: 'CANCELLED' } });
    return success(res, { message: '预约已取消' });
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// GET /api/activities - 活动列表
router.get('/activities', authenticate, async (req, res) => {
  try {
    const { parkId, category } = req.query;
    const where = { status: 'ACTIVE' };
    if (parkId) where.parkId = parkId;
    if (category) where.category = category;

    const activities = await prisma.activity.findMany({
      where,
      include: {
        park: { include: { district: true } },
        _count: { select: { signups: true } },
      },
      orderBy: { startTime: 'asc' },
    });
    return success(res, activities);
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// POST /api/activities/:id/signups - 报名活动
router.post('/activities/:id/signups', authenticate, async (req, res) => {
  try {
    const activity = await prisma.activity.findUnique({
      where: { id: req.params.id },
      include: { _count: { select: { signups: true } } },
    });
    if (!activity) return fail(res, 404, 'APP_404', '活动不存在');
    if (activity.status !== 'ACTIVE') return fail(res, 409, 'APP_409', '活动已结束或不可报名');
    if (activity._count.signups >= activity.maxSignups) return fail(res, 409, 'APP_409', '报名人数已满');

    const membership = await prisma.membership.findFirst({ where: { userId: req.user.userId } });
    if (!membership) return fail(res, 403, 'AUTH_403', '请先完成入驻才能报名活动');

    // 检查是否已报名
    const existing = await prisma.activitySignup.findUnique({
      where: { activityId_userId: { activityId: req.params.id, userId: req.user.userId } },
    });
    if (existing) return fail(res, 409, 'APP_409', '您已报名该活动');

    const signup = await prisma.activitySignup.create({
      data: {
        activityId: req.params.id,
        userId: req.user.userId,
        organizationId: membership.organizationId,
        status: 'REGISTERED',
      },
    });

    return success(res, { ...signup, message: '报名成功' });
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// GET /api/activities/signups/me - 我的报名
router.get('/activities/signups/me', authenticate, async (req, res) => {
  try {
    const signups = await prisma.activitySignup.findMany({
      where: { userId: req.user.userId },
      include: { activity: { include: { park: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return success(res, signups);
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

module.exports = router;
