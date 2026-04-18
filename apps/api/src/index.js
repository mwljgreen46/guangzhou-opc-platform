/**
 * OPC平台 API 主入口
 */
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const authRoutes = require('./modules/auth/auth.routes');
const applicationRoutes = require('./modules/application/application.routes');
const policyRoutes = require('./modules/policy/policy.routes');
const walletRoutes = require('./modules/wallet/wallet.routes');
const workbenchRoutes = require('./modules/workbench/workbench.routes');
const serviceDeskRoutes = require('./modules/service-desk/service-desk.routes');
const resourceActivityRoutes = require('./modules/resource-activity/resource-activity.routes');
const dashboardRoutes = require('./modules/dashboard/dashboard.routes');
const integrationRoutes = require('./modules/integration/integration.routes');
const adminRoutes = require('./modules/admin/admin.routes');

const app = express();

// 基础中间件
app.use(cors({ origin: '*' }));
app.use(express.json({ limit: '10mb' }));

// 请求日志
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// 路由挂载
app.use('/api/auth', authRoutes);
app.use('/api/applications', applicationRoutes);
app.use('/api/policies', policyRoutes);
app.use('/api/wallet', walletRoutes);
app.use('/api/workbench', workbenchRoutes);
app.use('/api/tickets', serviceDeskRoutes);
app.use('/api', resourceActivityRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/admin/dashboard', dashboardRoutes);
app.use('/api/integrations', integrationRoutes);

// 健康检查
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'opc-api', ts: new Date().toISOString() });
});

// 404 处理
app.use((req, res) => {
  res.status(404).json({ success: false, error: { code: 'APP_404', message: `路由未找到: ${req.method} ${req.path}` } });
});

// 全局错误处理
app.use((err, req, res, next) => {
  console.error('[ERROR]', err);
  res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: err.message || '服务器内部错误' } });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`\n🚀 OPC Platform API 启动成功`);
  console.log(`   地址: http://localhost:${PORT}`);
  console.log(`   健康检查: http://localhost:${PORT}/health\n`);
});
