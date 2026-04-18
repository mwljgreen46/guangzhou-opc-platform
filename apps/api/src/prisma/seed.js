/**
 * OPC平台 Demo 种子数据
 * 运行: node -r dotenv/config src/prisma/seed.js
 */
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 开始写入种子数据...');

  // ===== 清理旧数据（安全顺序） =====
  await prisma.auditLog.deleteMany();
  await prisma.activitySignup.deleteMany();
  await prisma.activity.deleteMany();
  await prisma.resourceBooking.deleteMany();
  await prisma.resourceItem.deleteMany();
  await prisma.ticketComment.deleteMany();
  await prisma.serviceTicket.deleteMany();
  await prisma.serviceItem.deleteMany();
  await prisma.modelUsageRecord.deleteMany();
  await prisma.walletLedger.deleteMany();
  await prisma.walletAccount.deleteMany();
  await prisma.skillCatalogCache.deleteMany();
  await prisma.modelCatalogCache.deleteMany();
  await prisma.policyPackage.deleteMany();
  await prisma.opcApplication.deleteMany();
  await prisma.membership.deleteMany();
  await prisma.organization.deleteMany();
  await prisma.userRole.deleteMany();
  await prisma.user.deleteMany();
  await prisma.park.deleteMany();
  await prisma.district.deleteMany();
  console.log('  ✓ 清理旧数据完成');

  // ===== 区域 =====
  const districtHz = await prisma.district.create({
    data: { name: '海珠区', code: 'HZ', description: '广州AI创新核心区，琶洲数字经济集聚地', servicePhone: '020-12345678' },
  });
  const districtHP = await prisma.district.create({
    data: { name: '黄埔区', code: 'HP', description: '广州科技创新高地，高新技术产业集群', servicePhone: '020-23456789' },
  });
  const districtNS = await prisma.district.create({
    data: { name: '南沙区', code: 'NS', description: '广州对外开放门户，出海服务示范区', servicePhone: '020-34567890' },
  });
  console.log('  ✓ 区域数据：3个区');

  // ===== 园区 =====
  const parkPZ = await prisma.park.create({
    data: { districtId: districtHz.id, name: '琶洲AI园区', description: '海珠区人工智能产业核心园区', address: '广州市海珠区阅江路588号' },
  });
  const parkKC = await prisma.park.create({
    data: { districtId: districtHP.id, name: '科创AI园区', description: '黄埔区高科技孵化器', address: '广州市黄埔区科学城科学大道101号' },
  });
  const parkCC = await prisma.park.create({
    data: { districtId: districtNS.id, name: '出海服务园区', description: '南沙区跨境数字服务集聚区', address: '广州市南沙区港前大道188号' },
  });
  console.log('  ✓ 园区数据：3个园区');

  // ===== 用户 =====
  const hash = (p) => bcrypt.hashSync(p, 10);
  const platformAdmin = await prisma.user.create({
    data: { mobile: '13800000001', email: 'admin@opc.gz', passwordHash: hash('Admin@2026'), displayName: '平台管理员', status: 'ACTIVE' },
  });
  const districtAdminHz = await prisma.user.create({
    data: { mobile: '13800000002', email: 'hz_admin@opc.gz', passwordHash: hash('Admin@2026'), displayName: '海珠区运营', status: 'ACTIVE' },
  });
  const parkAdminPZ = await prisma.user.create({
    data: { mobile: '13800000003', email: 'pz_admin@opc.gz', passwordHash: hash('Admin@2026'), displayName: '琶洲园区管理员', status: 'ACTIVE' },
  });
  const entAdmin = await prisma.user.create({
    data: { mobile: '13800000004', email: 'ent_admin@demo.com', passwordHash: hash('Demo@2026'), displayName: '灵犀工作室-李总', status: 'ACTIVE' },
  });
  const entMember = await prisma.user.create({
    data: { mobile: '13800000005', email: 'ent_member@demo.com', passwordHash: hash('Demo@2026'), displayName: '灵犀工作室-小王', status: 'ACTIVE' },
  });
  console.log('  ✓ 用户数据：5个测试账号');

  // ===== 角色 =====
  await prisma.userRole.createMany({
    data: [
      { userId: platformAdmin.id, role: 'PLATFORM_ADMIN' },
      { userId: districtAdminHz.id, role: 'DISTRICT_ADMIN', districtId: districtHz.id },
      { userId: parkAdminPZ.id, role: 'PARK_ADMIN', parkId: parkPZ.id },
    ],
  });
  console.log('  ✓ 角色数据：管理员权限配置完成');

  // ===== 企业组织 =====
  const org1 = await prisma.organization.create({
    data: {
      districtId: districtHz.id,
      parkId: parkPZ.id,
      name: '灵犀工作室',
      creditCode: '91440101MA5ABCDE1X',
      industryTag: 'AI应用',
      stage: '初创期',
      status: 'ACTIVE',
    },
  });
  const org2 = await prisma.organization.create({
    data: {
      districtId: districtHP.id,
      parkId: parkKC.id,
      name: '轻舟设计',
      industryTag: '创意设计',
      stage: '成长期',
      status: 'ACTIVE',
    },
  });
  const org3 = await prisma.organization.create({
    data: {
      districtId: districtNS.id,
      parkId: parkCC.id,
      name: '云策咨询',
      industryTag: '管理咨询',
      stage: '初创期',
      status: 'ACTIVE',
    },
  });
  console.log('  ✓ 企业数据：3个企业');

  // ===== 成员 =====
  await prisma.membership.createMany({
    data: [
      { userId: entAdmin.id, organizationId: org1.id, role: 'ORG_ADMIN' },
      { userId: entMember.id, organizationId: org1.id, role: 'ORG_MEMBER' },
    ],
  });
  console.log('  ✓ 成员数据：企业管理员+成员绑定完成');

  // ===== 政策包 =====
  await prisma.policyPackage.createMany({
    data: [
      {
        districtId: districtHz.id,
        parkId: parkPZ.id,
        name: '海珠入驻扶持包',
        summary: '面向海珠区OPC入驻企业，提供初始Token权益、场地优惠及法务财税专窗服务。',
        benefitJson: {
          tokens: 100000,
          discount: '工位6折',
          services: ['法务咨询', '财税咨询'],
          duration: '12个月',
        },
        tags: ['初创期', 'AI应用', '创意设计'],
        validFrom: new Date('2026-01-01'),
        validTo: new Date('2026-12-31'),
        status: 'ACTIVE',
      },
      {
        districtId: districtHP.id,
        name: '黄埔Token成长包',
        summary: '黄埔区高新技术企业专属Token权益包，按使用量分级发放。',
        benefitJson: {
          tokens: 200000,
          bonus: '季度考核达标额外发放50000Token',
          services: ['技术支持', '合规咨询'],
          duration: '6个月',
        },
        tags: ['成长期', '高新技术'],
        validFrom: new Date('2026-01-01'),
        validTo: new Date('2026-12-31'),
        status: 'ACTIVE',
      },
      {
        districtId: districtNS.id,
        name: '南沙出海服务包',
        summary: '南沙区跨境数字服务企业专属，提供出海合规、跨境财税与多语言AI能力。',
        benefitJson: {
          tokens: 150000,
          specialServices: ['出海合规', '跨境财税', '多语言AI助手'],
          duration: '12个月',
        },
        tags: ['出海', '跨境'],
        validFrom: new Date('2026-01-01'),
        validTo: new Date('2026-12-31'),
        status: 'ACTIVE',
      },
    ],
  });
  console.log('  ✓ 政策包数据：3个政策包');

  // ===== 钱包 =====
  const wallet1 = await prisma.walletAccount.create({
    data: {
      ownerType: 'ORG',
      ownerId: org1.id,
      districtId: districtHz.id,
      parkId: parkPZ.id,
      availableTokens: 80000n,
      frozenTokens: 0n,
      expiringTokens: 20000n,
    },
  });
  const wallet2 = await prisma.walletAccount.create({
    data: {
      ownerType: 'ORG',
      ownerId: org2.id,
      districtId: districtHP.id,
      availableTokens: 180000n,
      frozenTokens: 0n,
      expiringTokens: 0n,
    },
  });
  // 初始GRANT流水
  await prisma.walletLedger.createMany({
    data: [
      {
        walletAccountId: wallet1.id,
        bizType: 'GRANT',
        amount: 100000n,
        sourceType: 'POLICY',
        remark: '海珠入驻扶持包-初始权益',
        operatorUserId: districtAdminHz.id,
      },
      {
        walletAccountId: wallet1.id,
        bizType: 'CONSUME',
        amount: -20000n,
        sourceType: 'MODEL_USAGE',
        traceId: 'trace_seed_001',
        remark: 'GPT-4o Mini 调用消耗',
      },
      {
        walletAccountId: wallet2.id,
        bizType: 'GRANT',
        amount: 200000n,
        sourceType: 'POLICY',
        remark: '黄埔Token成长包-初始权益',
      },
    ],
  });
  console.log('  ✓ 钱包数据：余额与流水');

  // ===== 模型目录缓存 =====
  await prisma.modelCatalogCache.createMany({
    data: [
      {
        key: 'gpt-4o-mini',
        name: 'GPT-4o Mini',
        description: '快速通用对话模型，适合政策问答与文本生成',
        contextWindow: 128000,
        pricePer1kTokens: 0.01,
        tags: ['通用', '对话', '政策'],
        status: 'ACTIVE',
      },
      {
        key: 'deepseek-v3',
        name: 'DeepSeek V3',
        description: '国产高性能推理模型，适合中文专业分析',
        contextWindow: 64000,
        pricePer1kTokens: 0.005,
        tags: ['中文', '分析', '推理'],
        status: 'ACTIVE',
      },
    ],
  });

  // ===== Skills目录缓存 =====
  await prisma.skillCatalogCache.createMany({
    data: [
      {
        key: 'policy-summary',
        name: '政策摘要生成',
        description: '输入政策原文，自动生成结构化摘要与适用对象说明',
        inputFields: [{ name: 'policy_text', label: '政策原文', type: 'textarea', required: true }],
        isWhitelisted: false,
        status: 'ACTIVE',
      },
      {
        key: 'business-registration',
        name: '工商注册材料检查',
        description: '输入企业基础信息，检查注册材料完整性并给出建议清单',
        inputFields: [
          { name: 'company_name', label: '企业名称', type: 'text', required: true },
          { name: 'industry', label: '行业方向', type: 'text', required: false },
        ],
        isWhitelisted: false,
        status: 'ACTIVE',
      },
    ],
  });
  console.log('  ✓ 模型/Skills目录缓存：2个模型 + 2个Skills');

  // ===== 服务项 =====
  const svcLaw = await prisma.serviceItem.create({
    data: { name: '法务咨询', category: '法律服务', description: '提供合同审查、劳动法咨询等法律支持', sla: '48小时内回复', status: 'ACTIVE' },
  });
  const svcTax = await prisma.serviceItem.create({
    data: { name: '财税咨询', category: '财务服务', description: '记账、税务申报、发票开具等财税服务', sla: '24小时内回复', status: 'ACTIVE' },
  });
  const svcTech = await prisma.serviceItem.create({
    data: { name: '技术支持', category: '技术服务', description: '平台使用、AI能力对接、技术答疑', sla: '4小时内响应', status: 'ACTIVE' },
  });
  console.log('  ✓ 服务项数据：3个服务项');

  // ===== 工单 =====
  await prisma.serviceTicket.create({
    data: {
      ticketNo: 'TK-2026-0001',
      organizationId: org1.id,
      submitterUserId: entAdmin.id,
      serviceItemId: svcLaw.id,
      title: '合同模板审查需求',
      content: '需要帮忙审查一份与广告公司签署的服务合同，确认关键条款是否合规，重点关注知识产权归属条款。',
      priority: 'MEDIUM',
      status: 'NEW',
    },
  });
  await prisma.serviceTicket.create({
    data: {
      ticketNo: 'TK-2026-0002',
      organizationId: org1.id,
      submitterUserId: entMember.id,
      serviceItemId: svcTech.id,
      title: '工作台模型调用报错',
      content: '在工作台使用 DeepSeek V3 时提示"余额不足"，但钱包显示有余额，请协助排查。',
      priority: 'HIGH',
      status: 'ASSIGNED',
      assigneeUserId: parkAdminPZ.id,
    },
  });
  console.log('  ✓ 工单数据：2个工单');

  // ===== 资源 =====
  const roomA = await prisma.resourceItem.create({
    data: { parkId: parkPZ.id, name: '会议室A', category: '会议室', location: '琶洲AI园区3楼', capacity: 10, openHours: '09:00-18:00', status: 'ACTIVE' },
  });
  const stageB = await prisma.resourceItem.create({
    data: { parkId: parkPZ.id, name: '路演区B', category: '路演区', location: '琶洲AI园区1楼大厅', capacity: 50, openHours: '09:00-21:00', status: 'ACTIVE' },
  });
  console.log('  ✓ 资源数据：2个资源项');

  // ===== 活动 =====
  await prisma.activity.createMany({
    data: [
      {
        parkId: parkPZ.id,
        title: '海珠区OPC政策宣讲会',
        category: '政策宣讲',
        description: '解读海珠区2026年最新OPC扶持政策，现场答疑与入驻咨询',
        location: '琶洲AI园区路演区B',
        startTime: new Date('2026-04-25T14:00:00+08:00'),
        endTime: new Date('2026-04-25T17:00:00+08:00'),
        maxSignups: 50,
        status: 'ACTIVE',
      },
      {
        parkId: parkPZ.id,
        title: 'AI模型实战训练营',
        category: '技术培训',
        description: '手把手教你用OPC平台AI工作台：GPT-4o、DeepSeek实战演练，限额30人',
        location: '琶洲AI园区3楼会议室A',
        startTime: new Date('2026-05-10T09:00:00+08:00'),
        endTime: new Date('2026-05-10T17:00:00+08:00'),
        maxSignups: 30,
        status: 'ACTIVE',
      },
    ],
  });
  console.log('  ✓ 活动数据：2个活动');

  // ===== 入驻申请样例 =====
  await prisma.opcApplication.create({
    data: {
      applicantUserId: entAdmin.id,
      organizationId: org1.id,
      districtId: districtHz.id,
      parkId: parkPZ.id,
      organizationName: '灵犀工作室',
      projectDesc: '专注于AI驱动的内容创作与数字营销服务，致力于帮助中小企业实现AI赋能转型',
      needTags: ['政策支持', '算力/Token', '法务服务'],
      status: 'APPROVED',
      reviewComment: '符合园区AI应用方向，审批通过',
      reviewedAt: new Date('2026-04-15'),
    },
  });
  console.log('  ✓ 入驻申请样例数据');

  // ===== 模型调用记录样例 =====
  await prisma.modelUsageRecord.createMany({
    data: [
      {
        requestId: 'req_seed_001',
        traceId: 'trace_seed_001',
        userId: entAdmin.id,
        organizationId: org1.id,
        districtId: districtHz.id,
        parkId: parkPZ.id,
        invokeType: 'MODEL',
        targetKey: 'gpt-4o-mini',
        inputTokens: 356,
        outputTokens: 812,
        totalTokens: 1168,
        status: 'SUCCESS',
      },
      {
        requestId: 'req_seed_002',
        traceId: 'trace_seed_002',
        userId: entMember.id,
        organizationId: org1.id,
        districtId: districtHz.id,
        parkId: parkPZ.id,
        invokeType: 'SKILL',
        targetKey: 'policy-summary',
        inputTokens: 200,
        outputTokens: 350,
        totalTokens: 550,
        status: 'SUCCESS',
      },
      {
        requestId: 'req_seed_003',
        traceId: 'trace_seed_003',
        userId: entAdmin.id,
        organizationId: org1.id,
        districtId: districtHz.id,
        parkId: parkPZ.id,
        invokeType: 'MODEL',
        targetKey: 'deepseek-v3',
        inputTokens: 400,
        outputTokens: 600,
        totalTokens: 1000,
        status: 'SUCCESS',
      },
    ],
  });
  console.log('  ✓ 模型调用记录样例');

  console.log('\n✅ 种子数据写入完成！');
  console.log('\n📋 测试账号列表:');
  console.log('  平台管理员: 13800000001 / Admin@2026');
  console.log('  海珠区运营: 13800000002 / Admin@2026');
  console.log('  琶洲园区管理员: 13800000003 / Admin@2026');
  console.log('  企业管理员(灵犀): 13800000004 / Demo@2026');
  console.log('  企业成员(灵犀): 13800000005 / Demo@2026');
}

main()
  .catch((e) => {
    console.error('❌ 种子数据写入失败:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
