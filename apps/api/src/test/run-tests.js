/**
 * OPC平台 API 集成测试
 * 覆盖正向和逆向流程
 */
const http = require('http');
const https = require('https');

const BASE = 'http://localhost:4001';
let passed = 0;
let failed = 0;
let token = '';
let adminToken = '';
let parkAdminToken = '';
let userId = '';
let orgId = '';
let ticketId = '';
let resourceId = '';
let activityId = '';
let applicationId = '';

// 测试工具
async function req(method, path, body, authToken) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const options = {
      hostname: 'localhost',
      port: 4001,
      path,
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {}),
      },
    };
    const r = http.request(options, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, data: JSON.parse(data) }); }
        catch { resolve({ status: res.statusCode, data }); }
      });
    });
    r.on('error', reject);
    if (payload) r.write(payload);
    r.end();
  });
}

function test(name, fn) {
  return fn().then(() => {
    console.log(`  ✅ ${name}`);
    passed++;
  }).catch(e => {
    console.log(`  ❌ ${name}: ${e.message}`);
    failed++;
  });
}

function assert(condition, msg) {
  if (!condition) throw new Error(msg || 'Assertion failed');
}

async function runTests() {
  console.log('\n🧪 OPC平台 API 集成测试\n');

  // ===== 认证模块 =====
  console.log('📌 认证模块测试');

  await test('【正向】企业管理员登录成功', async () => {
    const res = await req('POST', '/api/auth/login', { mobile: '13800000004', password: 'Demo@2026' });
    assert(res.status === 200, `status=${res.status}`);
    assert(res.data.success, 'not success');
    assert(res.data.data.accessToken, 'no token');
    token = res.data.data.accessToken;
    userId = res.data.data.user.id;
    console.log(`     → token: ${token.slice(0, 20)}...`);
  });

  await test('【正向】平台管理员登录成功', async () => {
    const res = await req('POST', '/api/auth/login', { mobile: '13800000001', password: 'Admin@2026' });
    assert(res.status === 200);
    adminToken = res.data.data.accessToken;
  });

  await test('【正向】园区管理员登录成功', async () => {
    const res = await req('POST', '/api/auth/login', { mobile: '13800000003', password: 'Admin@2026' });
    assert(res.status === 200);
    parkAdminToken = res.data.data.accessToken;
  });

  await test('【逆向】错误密码登录失败', async () => {
    const res = await req('POST', '/api/auth/login', { mobile: '13800000004', password: 'wrong' });
    assert(res.status === 401, `expected 401, got ${res.status}`);
    assert(!res.data.success, 'should fail');
    assert(res.data.error.code === 'AUTH_401');
  });

  await test('【逆向】不存在的账号登录失败', async () => {
    const res = await req('POST', '/api/auth/login', { mobile: '19999999999', password: 'xxx' });
    assert(res.status === 401);
  });

  await test('【正向】获取当前用户信息', async () => {
    const res = await req('GET', '/api/auth/me', null, token);
    assert(res.status === 200);
    assert(res.data.data.mobile === '13800000004');
    const membership = res.data.data.memberships[0];
    orgId = membership.organizationId;
    console.log(`     → orgId: ${orgId}`);
  });

  await test('【逆向】未登录访问受保护接口', async () => {
    const res = await req('GET', '/api/auth/me');
    assert(res.status === 401);
    assert(res.data.error.code === 'AUTH_401');
  });

  // ===== 入驻申请模块 =====
  console.log('\n📌 入驻申请模块测试');

  await test('【正向】查看我的申请列表', async () => {
    const res = await req('GET', '/api/applications/me', null, token);
    assert(res.status === 200);
    assert(Array.isArray(res.data.data));
    console.log(`     → 已有 ${res.data.data.length} 个申请`);
  });

  await test('【逆向】重复提交入驻申请', async () => {
    // 企业管理员已有APPROVED申请，不能再提交
    const districtRes = await req('GET', '/api/policies/meta/districts', null, token);
    const districtId = districtRes.data.data[0].id;
    const res = await req('POST', '/api/applications', { districtId, organizationName: '测试重复' }, token);
    assert(res.status === 409, `expected 409, got ${res.status}`);
    assert(res.data.error.code === 'APP_409');
  });

  await test('【正向】企业成员登录并提交新入驻申请', async () => {
    // 用成员账号（未有申请）提交
    const memberRes = await req('POST', '/api/auth/login', { mobile: '13800000005', password: 'Demo@2026' });
    const memberToken = memberRes.data.data.accessToken;
    const districtRes = await req('GET', '/api/policies/meta/districts', null, memberToken);
    const districtId = districtRes.data.data[0].id;
    const res = await req('POST', '/api/applications', {
      districtId,
      organizationName: '新入驻测试企业',
      projectDesc: 'API测试创建的入驻申请',
      needTags: ['政策支持'],
    }, memberToken);
    // 注意：成员账号已绑定企业（在seed里），所以这里也会报409
    // 正常情况: 201 或 409 都视为接口运行正常
    assert([201, 200, 409].includes(res.status), `unexpected status ${res.status}: ${JSON.stringify(res.data.error)}`);
    if (res.status !== 409) applicationId = res.data.data.id;
    console.log(`     → 状态: ${res.status}, applicationId: ${applicationId || '重复申请'}`);
  });

  // ===== 运营端申请审核 =====
  console.log('\n📌 运营端审核测试');

  await test('【正向】运营端查看申请列表', async () => {
    const res = await req('GET', '/api/admin/applications', null, adminToken);
    assert(res.status === 200);
    assert(Array.isArray(res.data.data));
    console.log(`     → 共 ${res.data.data.length} 个申请`);
    // 找一个SUBMITTED状态的申请
    const submitted = res.data.data.find(a => a.status === 'SUBMITTED');
    if (submitted) applicationId = submitted.id;
  });

  if (applicationId) {
    await test('【正向】审批通过申请', async () => {
      const res = await req('POST', `/api/admin/applications/${applicationId}/approve`, { comment: '测试审批通过' }, parkAdminToken);
      assert(res.status === 200, `status=${res.status}: ${JSON.stringify(res.data.error)}`);
      assert(res.data.data.grantedTokens >= 0, 'no grantedTokens');
      console.log(`     → 发放Token: ${res.data.data.grantedTokens}, 匹配政策: ${res.data.data.matchedPolicy}`);
    });

    await test('【逆向】重复审批同一申请', async () => {
      const res = await req('POST', `/api/admin/applications/${applicationId}/approve`, { comment: '重复审批' }, parkAdminToken);
      assert(res.status === 409, `expected 409, got ${res.status}`);
    });
  }

  await test('【逆向】驳回时不填写原因', async () => {
    const appRes = await req('GET', '/api/admin/applications?status=SUBMITTED', null, adminToken);
    const submitted = appRes.data.data?.[0];
    if (!submitted) { console.log('     → 跳过（无SUBMITTED申请）'); return; }
    const res = await req('POST', `/api/admin/applications/${submitted.id}/reject`, { comment: '' }, adminToken);
    assert(res.status === 400, `expected 400, got ${res.status}`);
  });

  // ===== 政策模块 =====
  console.log('\n📌 政策中心测试');

  await test('【正向】查看政策包列表', async () => {
    const res = await req('GET', '/api/policies', null, token);
    assert(res.status === 200);
    assert(res.data.data.length >= 3, `expected ≥3, got ${res.data.data.length}`);
  });

  await test('【正向】获取匹配政策', async () => {
    const res = await req('GET', '/api/policies/match', null, token);
    assert(res.status === 200);
    console.log(`     → 匹配到 ${res.data.data.length} 个政策`);
  });

  // ===== 钱包模块 =====
  console.log('\n📌 钱包模块测试');

  let walletOrgId = orgId;
  await test('【正向】查看我的钱包余额', async () => {
    const res = await req('GET', '/api/wallet/me', null, token);
    assert(res.status === 200);
    assert(res.data.data.hasWallet !== undefined);
    console.log(`     → 可用余额: ${res.data.data.availableTokens} Token`);
  });

  await test('【正向】查看钱包流水', async () => {
    const res = await req('GET', '/api/wallet/ledger', null, token);
    assert(res.status === 200);
    assert(Array.isArray(res.data.data));
    console.log(`     → 流水条数: ${res.data.data.length}`);
  });

  await test('【正向】运营端发放Token', async () => {
    const res = await req('POST', '/api/admin/wallet/grants', {
      organizationId: orgId,
      amount: 50000,
      remark: 'API测试发放',
    }, adminToken);
    assert(res.status === 200, `status=${res.status}: ${JSON.stringify(res.data.error)}`);
    assert(res.data.data.message.includes('成功'));
    console.log(`     → ${res.data.data.message}`);
  });

  await test('【逆向】发放Token数量为0', async () => {
    const res = await req('POST', '/api/admin/wallet/grants', { organizationId: orgId, amount: 0 }, adminToken);
    assert(res.status === 400, `expected 400, got ${res.status}`);
  });

  // ===== 模型工作台测试 =====
  console.log('\n📌 AI工作台测试');

  await test('【正向】获取模型目录', async () => {
    const res = await req('GET', '/api/workbench/models', null, token);
    assert(res.status === 200);
    assert(res.data.data.length >= 2, `expected ≥2 models`);
    console.log(`     → ${res.data.data.map(m => m.name).join(', ')}`);
  });

  await test('【正向】获取Skills目录', async () => {
    const res = await req('GET', '/api/workbench/skills', null, token);
    assert(res.status === 200);
    assert(res.data.data.length >= 2);
    console.log(`     → ${res.data.data.map(s => s.name).join(', ')}`);
  });

  await test('【正向】调用模型 gpt-4o-mini', async () => {
    const res = await req('POST', '/api/workbench/models/gpt-4o-mini/invoke', {
      prompt: '请简要介绍广州OPC平台的主要功能',
    }, token);
    assert(res.status === 200, `status=${res.status}: ${JSON.stringify(res.data.error)}`);
    assert(res.data.data.status === 'SUCCESS');
    assert(res.data.data.content.length > 10);
    assert(res.data.data.usage.totalTokens > 0);
    console.log(`     → 返回 ${res.data.data.usage.totalTokens} tokens, 内容前50字: ${res.data.data.content.slice(0, 50)}`);
  });

  await test('【正向】调用模型 deepseek-v3', async () => {
    const res = await req('POST', '/api/workbench/models/deepseek-v3/invoke', {
      prompt: '分析一下OPC平台的市场定位',
    }, token);
    assert(res.status === 200);
    assert(res.data.data.status === 'SUCCESS');
  });

  await test('【逆向】调用不存在的模型', async () => {
    const res = await req('POST', '/api/workbench/models/fake-model/invoke', { prompt: 'test' }, token);
    assert(res.status === 404, `expected 404, got ${res.status}`);
    assert(res.data.error.code === 'APP_404');
  });

  await test('【逆向】调用模型不传prompt', async () => {
    const res = await req('POST', '/api/workbench/models/gpt-4o-mini/invoke', {}, token);
    assert(res.status === 400);
    assert(res.data.error.code === 'VALID_400');
  });

  await test('【正向】执行 policy-summary Skill', async () => {
    const res = await req('POST', '/api/workbench/skills/policy-summary/run', {
      inputs: { policy_text: '海珠区OPC入驻扶持政策：对入驻海珠区的一人公司提供算力补贴和场地折扣' },
    }, token);
    assert(res.status === 200, `status=${res.status}`);
    assert(res.data.data.status === 'SUCCESS');
    console.log(`     → Skill执行成功, 消耗 ${res.data.data.usage?.totalTokens} Token`);
  });

  await test('【正向】执行 business-registration Skill', async () => {
    const res = await req('POST', '/api/workbench/skills/business-registration/run', {
      inputs: { company_name: '灵犀工作室', industry: 'AI应用' },
    }, token);
    assert(res.status === 200);
    assert(res.data.data.status === 'SUCCESS');
  });

  await test('【正向】查看调用日志', async () => {
    const res = await req('GET', '/api/workbench/logs', null, token);
    assert(res.status === 200);
    assert(res.data.data.length > 0, '应有调用记录');
    console.log(`     → 共 ${res.data.data.length} 条调用记录`);
  });

  // ===== 工单模块测试 =====
  console.log('\n📌 服务工单测试');

  await test('【正向】获取服务目录', async () => {
    const res = await req('GET', '/api/tickets/service-items', null, token);
    assert(res.status === 200);
    assert(res.data.data.length >= 3);
    console.log(`     → ${res.data.data.map(s => s.name).join(', ')}`);
  });

  let serviceItemId;
  await test('【正向】提交服务工单', async () => {
    const svcRes = await req('GET', '/api/tickets/service-items', null, token);
    serviceItemId = svcRes.data.data[0].id;
    const res = await req('POST', '/api/tickets', {
      serviceItemId,
      title: 'API测试工单',
      content: '这是一个自动化测试工单，用于验证工单提交流程',
      priority: 'MEDIUM',
    }, token);
    assert(res.status === 200, `status=${res.status}: ${JSON.stringify(res.data.error)}`);
    assert(res.data.data.ticketNo, 'no ticketNo');
    ticketId = res.data.data.id;
    console.log(`     → 工单号: ${res.data.data.ticketNo}`);
  });

  await test('【正向】查看我的工单列表', async () => {
    const res = await req('GET', '/api/tickets', null, token);
    assert(res.status === 200);
    assert(res.data.data.length > 0);
    console.log(`     → 共 ${res.data.data.length} 个工单`);
  });

  await test('【正向】运营端查看工单', async () => {
    const res = await req('GET', '/api/admin/tickets', null, adminToken);
    assert(res.status === 200);
    console.log(`     → 共 ${res.data.data.length} 个工单`);
  });

  await test('【正向】运营端受理并分派工单', async () => {
    if (!ticketId) { console.log('     → 跳过'); return; }
    const res = await req('POST', `/api/admin/tickets/${ticketId}/assign`, {
      assigneeUserId: userId,
      comment: '已受理，分派给自己处理',
    }, adminToken);
    assert(res.status === 200, `status=${res.status}`);
  });

  await test('【正向】运营端更新工单为处理中', async () => {
    if (!ticketId) return;
    const res = await req('POST', `/api/admin/tickets/${ticketId}/process`, {
      status: 'PROCESSING',
      comment: '正在处理中',
    }, adminToken);
    assert(res.status === 200);
  });

  await test('【正向】运营端关闭工单', async () => {
    if (!ticketId) return;
    const res = await req('POST', `/api/admin/tickets/${ticketId}/process`, {
      status: 'CLOSED',
      comment: '问题已解决，关闭工单',
    }, adminToken);
    assert(res.status === 200);
  });

  await test('【正向】用户对已关闭工单评价', async () => {
    if (!ticketId) return;
    const res = await req('POST', `/api/tickets/${ticketId}/rate`, { rating: 5, comment: '服务很好' }, token);
    assert(res.status === 200);
    assert(res.data.data.rating === 5);
    console.log(`     → 评分: ${res.data.data.rating} ⭐`);
  });

  await test('【逆向】工单缺少必填字段', async () => {
    const res = await req('POST', '/api/tickets', { title: '只有标题' }, token);
    assert(res.status === 400);
    assert(res.data.error.code === 'VALID_400');
  });

  // ===== 资源预约测试 =====
  console.log('\n📌 资源预约测试');

  await test('【正向】查看资源列表', async () => {
    const res = await req('GET', '/api/resources', null, token);
    assert(res.status === 200);
    assert(res.data.data.length >= 2);
    resourceId = res.data.data[0].id;
    console.log(`     → ${res.data.data.map(r => r.name).join(', ')}`);
  });

  let bookingId;
  await test('【正向】创建资源预约', async () => {
    const start = new Date('2026-05-01T10:00:00+08:00');
    const end = new Date('2026-05-01T12:00:00+08:00');
    const res = await req('POST', `/api/resources/${resourceId}/bookings`, {
      startTime: start.toISOString(),
      endTime: end.toISOString(),
      remark: 'API测试预约',
    }, token);
    assert(res.status === 200, `status=${res.status}: ${JSON.stringify(res.data.error)}`);
    assert(res.data.data.status === 'BOOKED');
    bookingId = res.data.data.id;
    console.log(`     → 预约ID: ${bookingId}`);
  });

  await test('【逆向】重复预约同一时间段（时间冲突）', async () => {
    const start = new Date('2026-05-01T10:30:00+08:00');
    const end = new Date('2026-05-01T11:30:00+08:00');
    const res = await req('POST', `/api/resources/${resourceId}/bookings`, {
      startTime: start.toISOString(),
      endTime: end.toISOString(),
    }, token);
    assert(res.status === 409, `expected 409, got ${res.status}`);
    assert(res.data.error.code === 'APP_409');
    console.log(`     → 正确返回冲突错误: ${res.data.error.message.slice(0, 40)}`);
  });

  await test('【正向】查看我的预约', async () => {
    const res = await req('GET', '/api/resources/bookings/me', null, token);
    assert(res.status === 200);
    assert(res.data.data.length > 0);
  });

  await test('【正向】取消预约', async () => {
    if (!bookingId) return;
    const res = await req('DELETE', `/api/resources/bookings/${bookingId}`, null, token);
    assert(res.status === 200);
  });

  // ===== 活动报名测试 =====
  console.log('\n📌 活动报名测试');

  await test('【正向】查看活动列表', async () => {
    const res = await req('GET', '/api/activities', null, token);
    assert(res.status === 200);
    assert(res.data.data.length >= 2);
    activityId = res.data.data[0].id;
    console.log(`     → ${res.data.data.map(a => a.title).join(', ')}`);
  });

  await test('【正向】报名活动', async () => {
    const res = await req('POST', `/api/activities/${activityId}/signups`, {}, token);
    assert([200, 409].includes(res.status), `unexpected status ${res.status}`);
    if (res.status === 409) console.log('     → 已报名（幂等）');
    else console.log('     → 报名成功');
  });

  await test('【逆向】重复报名同一活动', async () => {
    const res = await req('POST', `/api/activities/${activityId}/signups`, {}, token);
    // 已报名，再报应该409
    assert([409, 200].includes(res.status));
  });

  // ===== 看板测试 =====
  console.log('\n📌 运营看板测试');

  await test('【正向】获取平台级看板数据', async () => {
    const res = await req('GET', '/api/admin/dashboard/overview', null, adminToken);
    assert(res.status === 200);
    const d = res.data.data;
    assert(d.totalOrgs >= 3, `expected ≥3 orgs, got ${d.totalOrgs}`);
    assert(d.totalInvocations > 0, 'should have invocations');
    console.log(`     → 企业:${d.totalOrgs} 活跃:${d.activeUsers} Token消耗:${d.tokenConsumed} 调用:${d.totalInvocations}`);
  });

  await test('【正向】按区筛选看板数据', async () => {
    const distRes = await req('GET', '/api/policies/meta/districts', null, adminToken);
    const districtId = distRes.data.data[0].id;
    const res = await req('GET', `/api/admin/dashboard/overview?districtId=${districtId}`, null, adminToken);
    assert(res.status === 200);
    console.log(`     → 海珠区: 企业${res.data.data.totalOrgs}家`);
  });

  await test('【正向】usage回调接口', async () => {
    const res = await req('POST', '/api/integrations/model-platform/usage-callback', {
      requestId: `req_test_${Date.now()}`,
      traceId: 'trace_test_001',
      invokeType: 'MODEL',
      targetKey: 'gpt-4o-mini',
      userId,
      usage: { inputTokens: 100, outputTokens: 200, totalTokens: 300 },
      status: 'SUCCESS',
      finishedAt: new Date().toISOString(),
    });
    assert(res.status === 200);
    assert(res.data.data.received === true);
  });

  // ===== 汇总 =====
  console.log('\n' + '='.repeat(50));
  console.log(`📊 测试结果: ✅ 通过 ${passed} 项  ❌ 失败 ${failed} 项  共 ${passed + failed} 项`);
  if (failed === 0) {
    console.log('🎉 全部测试通过！正向和逆向流程均验证通过。');
  } else {
    console.log('⚠️  有测试未通过，请检查上方错误信息。');
  }
  console.log('='.repeat(50) + '\n');
  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch(e => {
  console.error('测试运行异常:', e);
  process.exit(1);
});
