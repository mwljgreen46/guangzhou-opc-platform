# 广州OPC园区平台 · MVP Demo

> **技术栈**: Express.js (API) · Next.js 14 (Web) · PostgreSQL · Prisma ORM · JWT · Docker Compose  
> **状态**: ✅ 49/49 集成测试全部通过（正向 + 逆向流程）

---

## 目录

- [快速启动](#快速启动)
- [手动启动（开发模式）](#手动启动开发模式)
- [演示账号](#演示账号)
- [核心功能模块](#核心功能模块)
- [API接口文档](#api接口文档)
- [测试验证](#测试验证)
- [项目结构](#项目结构)
- [架构说明](#架构说明)

---

## 快速启动

### 前置要求

- Docker Desktop 已启动
- Node.js 18+ & pnpm 9+（`npm install -g pnpm@9`）

### 一键启动（Docker Compose）

```bash
# 1. 克隆/进入项目目录
cd opc-platform

# 2. 启动所有服务（PostgreSQL + Mock模型平台 + API + Web）
docker compose up -d

# 3. 初始化数据库（首次启动）
docker compose exec api node prisma/seed.js

# 4. 访问
open http://localhost:3000      # 用户门户
open http://localhost:3000/admin  # 运营管理后台
```

---

## 手动启动（开发模式）

适合本地开发调试，各服务独立运行：

### 1. 安装依赖

```bash
cd opc-platform
pnpm install
```

### 2. 启动 PostgreSQL（Docker）

```bash
docker run -d \
  --name opc_postgres \
  -e POSTGRES_USER=opc \
  -e POSTGRES_PASSWORD=opc_pass_2026 \
  -e POSTGRES_DB=opc_mvp \
  -p 5432:5432 \
  postgres:15-alpine
```

### 3. 初始化数据库

```bash
cd apps/api
# 运行 Prisma migrations
npx prisma migrate dev --name init
# 导入种子数据（含5个测试账号、3个企业、3个政策包等）
node prisma/seed.js
```

### 4. 启动 Mock 模型平台

```bash
cd apps/mock-mp
node src/server.js
# 服务运行在 http://localhost:3002
```

### 5. 启动 API 服务

```bash
cd apps/api
# .env 配置（已内置默认值）:
#   DATABASE_URL=postgresql://opc:opc_pass_2026@localhost:5432/opc_mvp
#   JWT_SECRET=opc_jwt_secret_2026_demo
#   MODEL_PLATFORM_BASE_URL=http://localhost:3002
#   PORT=4001
PORT=4001 node -r dotenv/config src/index.js
# API 运行在 http://localhost:4001
```

### 6. 启动前端 Web

```bash
cd apps/web
# 确保 .env.local 内容为:
#   NEXT_PUBLIC_API_URL=http://localhost:4001
npx next start -p 3100   # 生产模式
# 或
npx next dev -p 3100     # 开发模式（支持热更新）
# Web 运行在 http://localhost:3100
```

---

## 演示账号

| 角色 | 手机号 | 密码 | 说明 |
|------|--------|------|------|
| 平台超管 | 13800000001 | Admin@2026 | 可访问全部管理功能 |
| 区级管理员（海珠区） | 13800000002 | Admin@2026 | 管理海珠区范围数据 |
| 园区管理员（琶洲园区） | 13800000003 | Admin@2026 | 审批申请、发放Token |
| 企业管理员 | 13800000004 | Demo@2026 | 已入驻企业，有8万Token余额 |
| 企业成员 | 13800000005 | Demo@2026 | 已绑定企业 |

> 登录页面提供快捷一键登录按钮，无需手动输入账号密码。

---

## 核心功能模块

### 用户门户（/dashboard 起）

| 路由 | 功能 | 说明 |
|------|------|------|
| `/login` | 登录 | JWT认证，支持快捷账号切换 |
| `/dashboard` | 个人主页 | 钱包余额、政策推荐、AI调用记录 |
| `/apply` | 入驻申请 | 填写企业信息提交审核 |
| `/policies` | 政策中心 | 浏览政策包，查看匹配推荐 |
| `/workbench` | AI工作台 | 调用大模型（GPT-4o Mini / DeepSeek V3）、执行Skills |
| `/services` | 服务工单 | 提交工单、查看进度、评价 |
| `/resources` | 资源预约 | 预约会议室/路演区，防冲突检测 |

### 运营管理后台（/admin 前缀）

| 路由 | 功能 |
|------|------|
| `/admin/dashboard` | 运营看板（企业数/活跃用户/Token消耗/调用量） |
| `/admin/applications` | 入驻申请审核（通过/驳回，自动创建钱包+发Token） |
| `/admin/wallet` | Token发放管理 |
| `/admin/tickets` | 工单管理（受理/分派/处理/关闭） |
| `/admin/policies` | 政策包管理（增删改） |

---

## API接口文档

### 基础信息

- **Base URL**: `http://localhost:4001`
- **认证方式**: `Authorization: Bearer <JWT>`
- **统一响应格式**:
  ```json
  { "success": true, "data": {...} }
  { "success": false, "error": { "code": "ERR_CODE", "message": "..." } }
  ```

### 主要端点

#### 认证
```
POST /api/auth/login          # 登录，返回 accessToken
GET  /api/auth/me             # 获取当前用户信息（含角色/企业）
POST /api/auth/register       # 注册新用户（Demo用）
```

#### 入驻申请
```
GET  /api/applications/me     # 我的申请列表
POST /api/applications        # 提交入驻申请
```

#### 政策中心
```
GET  /api/policies            # 政策包列表（支持 districtId/parkId 筛选）
GET  /api/policies/match      # 基于当前用户企业的智能匹配
GET  /api/policies/meta/districts  # 行政区列表
GET  /api/policies/meta/parks      # 园区列表
```

#### AI工作台
```
GET  /api/workbench/models              # 模型目录
GET  /api/workbench/skills              # Skills目录
POST /api/workbench/models/:key/invoke  # 调用模型（自动扣Token）
POST /api/workbench/skills/:key/run     # 执行Skill
GET  /api/workbench/logs                # 调用日志
POST /api/workbench/sync                # 同步目录
```

#### 钱包
```
GET  /api/wallet/me           # 钱包余额
GET  /api/wallet/ledger       # 流水记录
```

#### 服务工单
```
GET  /api/tickets/service-items         # 服务目录
GET  /api/tickets                       # 我的工单
POST /api/tickets                       # 提交工单
POST /api/tickets/:id/comment           # 添加评论
POST /api/tickets/:id/rate              # 评价工单
```

#### 资源预约
```
GET  /api/resources                     # 资源列表
POST /api/resources/:id/bookings        # 创建预约（含冲突检测）
GET  /api/resources/bookings/me         # 我的预约
DELETE /api/resources/bookings/:id      # 取消预约
GET  /api/activities                    # 活动列表
POST /api/activities/:id/signups        # 报名活动
```

#### 运营管理
```
GET  /api/admin/applications            # 申请列表（支持status筛选）
POST /api/admin/applications/:id/approve  # 审批通过（自动发Token）
POST /api/admin/applications/:id/reject   # 驳回（需填comment）
POST /api/admin/wallet/grants           # 手动发放Token
GET  /api/admin/tickets                 # 工单列表
POST /api/admin/tickets/:id/assign      # 受理分派
POST /api/admin/tickets/:id/process     # 更新状态
POST /api/admin/policies                # 创建政策包
GET  /api/admin/dashboard/overview      # 运营看板数据
```

#### Mock模型平台（:3002）
```
GET  /mp/models               # 模型列表（gpt-4o-mini, deepseek-v3）
GET  /mp/skills               # Skills列表
POST /mp/chat/completions     # 模拟模型调用
POST /mp/skills/:id/run       # 模拟Skill执行
```

---

## 测试验证

```bash
# 运行全量集成测试（需要API服务在运行）
cd apps/api
node src/test/run-tests.js
```

**测试覆盖范围（49个测试用例）：**

| 模块 | 正向 | 逆向 |
|------|------|------|
| 认证 | 登录成功、获取用户信息 | 错误密码、未知账号、未登录访问 |
| 入驻申请 | 查看申请、提交申请 | 重复提交（409） |
| 审核流程 | 审批通过（自动发Token） | 重复审批、驳回无原因（400） |
| 政策中心 | 列表、智能匹配 | — |
| 钱包 | 余额、流水、发放Token | 发放0 Token（400） |
| AI工作台 | 模型调用、Skill执行、日志 | 不存在模型（404）、缺少prompt（400） |
| 服务工单 | 完整生命周期 NEW→CLOSED→评价 | 缺少必填字段（400） |
| 资源预约 | 创建、查看、取消 | 时间段冲突（409） |
| 活动报名 | 报名、幂等处理 | 重复报名 |
| 运营看板 | 平台级、区级筛选 | — |
| Usage回调 | 异步回调接口 | — |

---

## 项目结构

```
opc-platform/
├── docker-compose.yml          # 一键启动配置
├── package.json                # pnpm workspace根配置
├── pnpm-workspace.yaml
├── apps/
│   ├── api/                    # 后端 API（Express + Prisma）
│   │   ├── src/
│   │   │   ├── index.js        # 入口，中间件，路由挂载
│   │   │   ├── common/
│   │   │   │   └── utils.js    # JWT认证、RBAC、响应工具
│   │   │   ├── modules/
│   │   │   │   ├── auth/       # 认证模块
│   │   │   │   ├── application/ # 入驻申请
│   │   │   │   ├── policy/     # 政策中心
│   │   │   │   ├── wallet/     # Token钱包
│   │   │   │   ├── workbench/  # AI工作台
│   │   │   │   ├── service-desk/ # 服务工单
│   │   │   │   ├── resource-activity/ # 资源&活动
│   │   │   │   ├── admin/      # 运营管理
│   │   │   │   ├── dashboard/  # 运营看板
│   │   │   │   └── integration/ # 外部回调
│   │   │   ├── prisma/
│   │   │   │   └── seed.js     # 初始化种子数据
│   │   │   └── test/
│   │   │       └── run-tests.js # 集成测试套件
│   │   ├── prisma/
│   │   │   └── schema.prisma   # 数据库模型（20+张表）
│   │   └── .env                # 环境配置
│   ├── web/                    # 前端（Next.js 14 + Ant Design）
│   │   ├── src/app/
│   │   │   ├── login/          # 登录页
│   │   │   ├── dashboard/      # 用户主页
│   │   │   ├── apply/          # 入驻申请
│   │   │   ├── policies/       # 政策中心
│   │   │   ├── workbench/      # AI工作台
│   │   │   ├── services/       # 服务工单
│   │   │   ├── resources/      # 资源预约
│   │   │   └── admin/          # 运营后台
│   │   └── .env.local          # 前端环境（API地址）
│   └── mock-mp/                # Mock模型平台（Express）
│       └── src/server.js       # 模拟GPT-4o-mini & DeepSeek V3
└── packages/
    └── shared/                 # 共享类型/常量
```

---

## 架构说明

### Token经济体系

```
申请通过 → 自动匹配政策包 → 创建WalletAccount → 发放初始Token
用户调用模型 → 检查余额 → 代理转发Mock-MP → 记录ModelUsageRecord → 扣减Token
管理员手动发放 → WalletLedger记录(GRANT/CONSUME)
```

### 审核流程

```
用户提交申请 (SUBMITTED)
  ↓ 园区管理员审批
通过 → 自动创建Organization + WalletAccount + GRANT Token + 绑定Membership
驳回 → status=REJECTED，需填写原因
```

### 工单生命周期

```
NEW → ASSIGNED（分派）→ PROCESSING（处理中）→ CLOSED（关闭）
                                                    ↓
                                               用户评价（1-5星）
```

### 角色权限（RBAC）

| 角色 | 权限范围 |
|------|---------|
| PLATFORM_ADMIN | 全平台所有数据 |
| DISTRICT_ADMIN | 本区域数据 |
| PARK_ADMIN | 本园区数据 + 审批权限 |
| SERVICE_STAFF | 工单处理权限 |
| ORG_ADMIN | 本企业数据 + Token管理 |
| ORG_MEMBER | 基础用户功能 |

---

*生成时间: 2026-04-18 | Demo版本，仅用于功能演示*
