/**
 * 认证模块 - 登录/注册/我的信息
 */
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { prisma, JWT_SECRET, success, fail, authenticate, getUserRoles } = require('../../common/utils');

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { mobile, password } = req.body;
    if (!mobile || !password) {
      return fail(res, 400, 'VALID_400', '手机号和密码不能为空');
    }

    const user = await prisma.user.findUnique({ where: { mobile } });
    if (!user) return fail(res, 401, 'AUTH_401', '账号不存在');
    if (user.status !== 'ACTIVE') return fail(res, 401, 'AUTH_401', '账号已被禁用');

    const valid = bcrypt.compareSync(password, user.passwordHash);
    if (!valid) return fail(res, 401, 'AUTH_401', '密码错误');

    // 获取角色
    const roles = await getUserRoles(user.id);
    const roleNames = roles.map(r => r.role);

    // 获取组织
    const memberships = await prisma.membership.findMany({
      where: { userId: user.id },
      include: { organization: { include: { district: true, park: true } } },
    });

    const roleDetails = roles.map(r => ({
      role: r.role,
      districtId: r.districtId,
      parkId: r.parkId,
    }));

    // 生成 token
    const payload = {
      userId: user.id,
      mobile: user.mobile,
      displayName: user.displayName,
      roles: roleNames,
      roleDetails,
      memberships: memberships.map(m => ({
        organizationId: m.organizationId,
        orgName: m.organization.name,
        orgRole: m.role,
        districtId: m.organization.districtId,
        parkId: m.organization.parkId,
      })),
    };
    const accessToken = jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });

    // 更新最后登录时间
    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });

    return success(res, {
      accessToken,
      user: {
        id: user.id,
        mobile: user.mobile,
        displayName: user.displayName,
        email: user.email,
        roles: roleNames,
        roleDetails,
        memberships: payload.memberships,
      },
    });
  } catch (e) {
    console.error(e);
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// GET /api/auth/me
router.get('/me', authenticate, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
      select: { id: true, mobile: true, email: true, displayName: true, status: true, createdAt: true, lastLoginAt: true },
    });
    if (!user) return fail(res, 404, 'APP_404', '用户不存在');

    const roles = await getUserRoles(req.user.userId);
    const memberships = await prisma.membership.findMany({
      where: { userId: req.user.userId },
      include: { organization: { include: { district: true, park: true } } },
    });

    return success(res, {
      ...user,
      roles: roles.map(r => r.role),
      roleDetails: roles,
      memberships: memberships.map(m => ({
        organizationId: m.organizationId,
        orgName: m.organization.name,
        orgRole: m.role,
        districtId: m.organization.districtId,
        parkId: m.organization.parkId,
        district: m.organization.district,
        park: m.organization.park,
        orgStatus: m.organization.status,
      })),
    });
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

// POST /api/auth/register (Demo用)
router.post('/register', async (req, res) => {
  try {
    const { mobile, password, displayName, email } = req.body;
    if (!mobile || !password || !displayName) {
      return fail(res, 400, 'VALID_400', '手机号、密码、姓名不能为空');
    }
    const existing = await prisma.user.findUnique({ where: { mobile } });
    if (existing) return fail(res, 409, 'APP_409', '手机号已注册');

    const passwordHash = bcrypt.hashSync(password, 10);
    const user = await prisma.user.create({
      data: { mobile, email, passwordHash, displayName, status: 'ACTIVE' },
    });

    return success(res, { id: user.id, mobile: user.mobile, displayName: user.displayName });
  } catch (e) {
    return fail(res, 500, 'INTERNAL_ERROR', e.message);
  }
});

module.exports = router;
