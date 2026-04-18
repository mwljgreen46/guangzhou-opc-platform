/**
 * 服务工单模块
 */
const router = require('express').Router();
const { prisma, success, fail, authenticate, genTicketNo } = require('../../common/utils');

// GET /api/tickets - 我的工单
router.get('/', authenticate, async (req, res) => {
  try {
    const { page = 1, pageSize = 20, status } = req.query;
    const membership = await prisma.membership.findFirst({ where: { userId: req.user.userId } });

    const where = {};
    if (membership) {
      where.OR = [
        { submitterUserId: req.user.userId },
        { organizationId: membership.organizationId },
      ];
    } else {
      where.submitterUserId = req.user.userId;
    }
    if (status) where.status = status;

    const [total, items] = await Promise.all([
      prisma.serviceTicket.count({ where }),
      prisma.serviceTicket.findMany({
        where,
        include: {
          serviceItem: true,
          submitter: { select: { displayName: true } },
          assignee: { select: { displayName: true } },
          organization: { select: { name: true } },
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

// POST /api/tickets - 提交工单
router.post('/', authenticate, async (req, res) => {
  try {
    const { serviceItemId, title, content, priority = 'MEDIUM' } = req.body;
    if (!serviceItemId || !title || !content) {
      return fail(res, 400, 'VALID_400', '服务项、标题、内容不能为空');
    }

    const svcItem = await prisma.serviceItem.findUnique({ where: { id: serviceItemId } });
    if (!svcItem) return fail(res, 404, 'APP_404', '服务项不存在');

    const membership = await prisma.membership.findFirst({ where: { userId: req.user.userId } });
    if (!membership) return fail(res, 403, 'AUTH_403', '请先完成入驻才能提交工单');

    const ticket = await prisma.serviceTicket.create({
      data: {
        ticketNo: genTicketNo(),
        organizationId: membership.organizationId,
        submitterUserId: req.user.userId,
        serviceItemId,
        title,
        content,
        priority,
        status: 'NEW',
      },
      include: { serviceItem: true },
    });

    return success(res, ticket);
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// POST /api/tickets/:id/comment - 补充信息
router.post('/:id/comment', authenticate, async (req, res) => {
  try {
    const { content } = req.body;
    const ticket = await prisma.serviceTicket.findUnique({ where: { id: req.params.id } });
    if (!ticket) return fail(res, 404, 'APP_404', '工单不存在');

    const comment = await prisma.ticketComment.create({
      data: { ticketId: ticket.id, userId: req.user.userId, content },
    });

    // 如果是 PENDING_INFO 状态，补充后变为 PROCESSING
    if (ticket.status === 'PENDING_INFO') {
      await prisma.serviceTicket.update({ where: { id: ticket.id }, data: { status: 'PROCESSING' } });
    }

    return success(res, comment);
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// POST /api/tickets/:id/rate - 评价
router.post('/:id/rate', authenticate, async (req, res) => {
  try {
    const { rating, comment } = req.body;
    const ticket = await prisma.serviceTicket.findUnique({ where: { id: req.params.id } });
    if (!ticket) return fail(res, 404, 'APP_404', '工单不存在');
    if (ticket.status !== 'CLOSED') return fail(res, 409, 'APP_409', '只有已关闭的工单才能评价');
    if (ticket.submitterUserId !== req.user.userId) return fail(res, 403, 'AUTH_403', '只有提交人才能评价');

    const updated = await prisma.serviceTicket.update({
      where: { id: ticket.id },
      data: { rating, closeComment: comment },
    });
    return success(res, updated);
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// GET /api/service-items - 服务目录
router.get('/service-items', authenticate, async (req, res) => {
  try {
    const items = await prisma.serviceItem.findMany({ where: { status: 'ACTIVE' }, orderBy: { category: 'asc' } });
    return success(res, items);
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// POST /api/appointments - 服务预约
router.post('/appointments', authenticate, async (req, res) => {
  try {
    const { serviceItemId, appointmentTime, remark } = req.body;
    if (!serviceItemId || !appointmentTime) return fail(res, 400, 'VALID_400', '服务项和预约时间不能为空');

    const membership = await prisma.membership.findFirst({ where: { userId: req.user.userId } });
    if (!membership) return fail(res, 403, 'AUTH_403', '请先完成入驻');

    // 简单记录为工单（Demo阶段）
    const svcItem = await prisma.serviceItem.findUnique({ where: { id: serviceItemId } });
    const ticket = await prisma.serviceTicket.create({
      data: {
        ticketNo: genTicketNo(),
        organizationId: membership.organizationId,
        submitterUserId: req.user.userId,
        serviceItemId,
        title: `预约${svcItem?.name || '服务'}`,
        content: `预约时间：${appointmentTime}\n备注：${remark || '无'}`,
        priority: 'MEDIUM',
        status: 'NEW',
      },
    });

    return success(res, { ticketNo: ticket.ticketNo, appointmentTime, message: '预约已提交，等待确认' });
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

module.exports = router;
