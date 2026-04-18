/**
 * API 工具函数
 */
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export function getToken() {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('opc_token');
}

export function setToken(token) {
  localStorage.setItem('opc_token', token);
}

export function removeToken() {
  localStorage.removeItem('opc_token');
  localStorage.removeItem('opc_user');
}

export function getUser() {
  if (typeof window === 'undefined') return null;
  try {
    return JSON.parse(localStorage.getItem('opc_user') || 'null');
  } catch {
    return null;
  }
}

export function setUser(user) {
  localStorage.setItem('opc_user', JSON.stringify(user));
}

export async function apiFetch(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json();

  if (!res.ok) {
    const err = new Error(data?.error?.message || `HTTP ${res.status}`);
    err.code = data?.error?.code;
    err.status = res.status;
    throw err;
  }

  return data;
}

export async function apiGet(path) {
  return apiFetch(path, { method: 'GET' });
}

export async function apiPost(path, body) {
  return apiFetch(path, { method: 'POST', body: JSON.stringify(body) });
}

export async function apiPut(path, body) {
  return apiFetch(path, { method: 'PUT', body: JSON.stringify(body) });
}

export async function apiDelete(path) {
  return apiFetch(path, { method: 'DELETE' });
}

// 角色判断
export function isAdmin(user) {
  return user?.roles?.some(r => ['PLATFORM_ADMIN', 'DISTRICT_ADMIN', 'PARK_ADMIN', 'SERVICE_STAFF'].includes(r));
}

export function isPlatformAdmin(user) {
  return user?.roles?.includes('PLATFORM_ADMIN');
}

export function isDistrictAdmin(user) {
  return user?.roles?.includes('DISTRICT_ADMIN');
}

export function isParkAdmin(user) {
  return user?.roles?.includes('PARK_ADMIN');
}

export function isOrgAdmin(user) {
  return user?.roles?.includes('ORG_ADMIN') || user?.memberships?.some(m => m.orgRole === 'ORG_ADMIN');
}

export function hasOrg(user) {
  return user?.memberships?.length > 0;
}

export function getUserOrg(user) {
  return user?.memberships?.[0];
}

// 格式化 Token 数字
export function formatTokens(n) {
  const num = Number(n) || 0;
  if (num >= 10000) return `${(num / 10000).toFixed(1)}万`;
  return num.toLocaleString();
}
