const express = require('express');
const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3002;

// Mock 模型目录
const MODELS = [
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
];

// Mock Skills 目录
const SKILLS = [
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
];

// GET /mp/models
app.get('/mp/models', (req, res) => {
  res.json({ success: true, data: MODELS });
});

// GET /mp/skills
app.get('/mp/skills', (req, res) => {
  res.json({ success: true, data: SKILLS });
});

// POST /mp/chat/completions
app.post('/mp/chat/completions', (req, res) => {
  const { prompt, model, maxTokens = 500 } = req.body;
  const userId = req.headers['x-opc-user-id'];
  const traceId = req.headers['x-opc-trace-id'] || `trace_mock_${Date.now()}`;
  const requestId = `req_mock_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  // 模拟 token 计算
  const inputTokens = Math.ceil((prompt || '').length / 3) + 50;
  const outputTokens = Math.min(maxTokens, 200 + Math.floor(Math.random() * 300));
  const totalTokens = inputTokens + outputTokens;

  // 模拟响应内容
  const responses = {
    'gpt-4o-mini': `[GPT-4o Mini 回复] 您好！关于"${(prompt || '').slice(0, 30)}..."的问题，根据广州OPC园区平台的相关政策，入驻企业可享受以下支持：\n\n1. **算力权益**：初始发放 100,000 Token 用于模型调用\n2. **政策扶持**：按区域差异提供税收减免、场地补贴等\n3. **服务支持**：法务、财税、技术咨询等专窗服务\n\n如需了解具体政策详情，请前往政策中心查看匹配政策包。`,
    'deepseek-v3': `[DeepSeek V3 分析] 针对您的问题"${(prompt || '').slice(0, 30)}..."，以下是专业分析：\n\n**核心要点**：广州OPC平台为一人公司提供全方位数字化支持，涵盖AI工具使用、园区服务对接和政策权益兑现三个维度。\n\n**建议行动**：\n- 完成企业入驻认证\n- 领取初始Token权益\n- 使用AI工作台提升运营效率\n\n平台支持多种模型切换，可根据任务类型灵活选择。`,
  };

  const content = responses[model] || responses['gpt-4o-mini'];

  setTimeout(() => {
    res.json({
      requestId,
      traceId,
      status: 'SUCCESS',
      content,
      usage: { inputTokens, outputTokens, totalTokens },
      model,
      finishedAt: new Date().toISOString(),
    });
  }, 600 + Math.random() * 800);
});

// POST /mp/skills/:skillId/run
app.post('/mp/skills/:skillId/run', (req, res) => {
  const { skillId } = req.params;
  const { inputs } = req.body;
  const traceId = req.headers['x-opc-trace-id'] || `trace_mock_${Date.now()}`;
  const requestId = `req_skill_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const inputTokens = 200;
  const outputTokens = 350;
  const totalTokens = inputTokens + outputTokens;

  const skillResults = {
    'policy-summary': {
      summary: '政策名称：海珠区OPC入驻扶持政策包\n适用对象：在海珠区注册的一人公司/轻团队\n核心权益：\n- Token补贴：初始发放50,000Token，按季度续期\n- 场地优惠：琶洲园区工位享6折优惠\n- 服务绿色通道：优先接入财税、法务专窗\n办理材料：营业执照、身份证、企业信息表',
      keyPoints: ['Token补贴', '场地优惠', '专窗服务'],
      applicableStages: ['初创期', '成长期'],
    },
    'business-registration': {
      checkResult: '材料完整性检查通过 ✓',
      missingItems: [],
      suggestions: [
        '建议准备银行开户证明用于后续补贴发放',
        '经营范围建议包含"技术服务"以便享受高新技术优惠',
        '注意统一社会信用代码与营业执照一致',
      ],
      estimatedDays: '约5-7个工作日完成注册',
    },
  };

  const result = skillResults[skillId] || { message: 'Skill 执行完成', inputs };

  setTimeout(() => {
    res.json({
      requestId,
      traceId,
      status: 'SUCCESS',
      result,
      usage: { inputTokens, outputTokens, totalTokens },
      skillId,
      finishedAt: new Date().toISOString(),
    });
  }, 800 + Math.random() * 600);
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'mock-model-platform', ts: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`[Mock Model Platform] Running on port ${PORT}`);
  console.log(`  Models: GET http://localhost:${PORT}/mp/models`);
  console.log(`  Skills: GET http://localhost:${PORT}/mp/skills`);
  console.log(`  Chat:   POST http://localhost:${PORT}/mp/chat/completions`);
});
