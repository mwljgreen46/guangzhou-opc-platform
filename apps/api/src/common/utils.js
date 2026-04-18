/**
 * 公共工具函数与中间件
 */
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET || 'opc_jwt_secret_2026_demo';

// 成功响应
function success(res, data, pagination) {
  const resp = { success: true, data };
  if (pagination) resp.pagination = pagination;
  return res.json(resp);
}

// 错误响应
function fail(res, statusCode, code, message) {
  return res.status(statusCode).json({ success: false, error: { code, message } });
}

// JWT 认证中间件
function authenticate(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) {
    return fail(res, 401, 'AUTH_401', '未登录或Token失效');
  }
  try {
    const token = auth.slice(7);
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    next();
  } catch (e) {
    return fail(res, 401, 'AUTH_401', 'Token无效或已过期');
  }
}

// 角色权限中间件
function requireRoles(...roles) {
  return (req, res, next) => {
    if (!req.user) return fail(res, 401, 'AUTH_401', '未登录');
    const userRoles = req.user.roles || [];
    const hasRole = roles.some(r => userRoles.includes(r));
    if (!hasRole) return fail(res, 403, 'AUTH_403', `需要以下角色之一: ${roles.join(', ')}`);
    next();
  };
}

// 获取用户组织（第一个）
async function getUserOrg(userId) {
  const membership = await prisma.membership.findFirst({
    where: { userId },
    include: { organization: true },
  });
  return membership?.organization || null;
}

// 获取用户角色列表
async function getUserRoles(userId) {
  const roles = await prisma.userRole.findMany({ where: { userId } });
  return roles;
}

// 生成工单编号
function genTicketNo() {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return `TK-${ymd}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

// 生成 traceId
function genTraceId() {
  return `trace_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

// 生成 requestId
function genRequestId() {
  return `req_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

module.exports = {
  prisma,
  JWT_SECRET,
  success,
  fail,
  authenticate,
  requireRoles,
  getUserOrg,
  getUserRoles,
  genTicketNo,
  genTraceId,
  genRequestId,
};
