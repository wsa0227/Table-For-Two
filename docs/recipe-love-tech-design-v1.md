# 菜谱互动网站 技术设计 v1.0

## 1. 文档信息
- 项目：`Love Recipe`
- 版本：`v1.0 (MVP)`
- 日期：`2026-02-28`
- 目标：定义可直接开发的技术实现方案

## 2. 总体架构

### 2.1 技术栈
- 前端：Next.js (App Router) + TypeScript + Tailwind CSS
- 后端：Next.js Route Handlers（同仓 API）
- 数据库：PostgreSQL（Supabase）
- 鉴权：Supabase Auth（Email Magic Link）
- 存储：Supabase Storage（用户上传图）
- AI 生图：OpenAI Images API（仅菜谱封面）
- 部署：Vercel（Web）+ Supabase（DB/Auth/Storage）

### 2.2 架构原则
- 单体全栈优先：降低部署和协作复杂度
- 空间隔离优先：所有业务数据按 `space_id` 隔离
- 状态机驱动：订单状态必须受控流转
- 可扩展：当前支持情侣，结构上天然支持多人

## 3. 逻辑域划分
- `auth`：登录、会话、成员识别
- `space`：空间、成员、角色权限
- `recipe`：菜谱、步骤、媒体管理
- `order`：点菜请求与状态流转
- `ledger`：亲亲/抱抱兑现流水
- `ai-media`：封面图生成与额度控制

## 4. 数据模型（PostgreSQL）

### 4.1 表结构

#### `users`
- `id` uuid pk
- `email` text unique not null
- `display_name` text
- `avatar_url` text
- `created_at` timestamptz default now()

#### `spaces`
- `id` uuid pk
- `name` text not null
- `owner_user_id` uuid not null
- `created_at` timestamptz default now()

#### `space_members`
- `id` uuid pk
- `space_id` uuid not null
- `user_id` uuid not null
- `role` text not null check role in ('owner','admin','member')
- `status` text not null check status in ('active','invited')
- `joined_at` timestamptz
- unique (`space_id`, `user_id`)

#### `recipes`
- `id` uuid pk
- `space_id` uuid not null
- `title` text not null
- `description` text
- `duration_minutes` int
- `difficulty` text check difficulty in ('easy','medium','hard')
- `tags` text[] default '{}'
- `cover_image_url` text
- `cover_image_source` text check cover_image_source in ('upload','ai')
- `created_by` uuid not null
- `updated_by` uuid
- `created_at` timestamptz default now()
- `updated_at` timestamptz default now()

#### `recipe_steps`
- `id` uuid pk
- `recipe_id` uuid not null
- `step_no` int not null
- `title` text
- `instruction` text not null
- `image_url` text
- unique (`recipe_id`, `step_no`)

#### `orders`
- `id` uuid pk
- `space_id` uuid not null
- `recipe_id` uuid not null
- `requested_by` uuid not null
- `accepted_by` uuid
- `note` text
- `expected_date` date
- `status` text not null check status in ('requested','accepted','cooked','redeemed')
- `created_at` timestamptz default now()
- `updated_at` timestamptz default now()

#### `order_rewards`
- `order_id` uuid pk
- `kiss_count` int not null default 0
- `hug_count` int not null default 0
- check (`kiss_count >= 0 and hug_count >= 0`)

#### `reward_ledger`
- `id` uuid pk
- `space_id` uuid not null
- `order_id` uuid not null
- `from_user_id` uuid
- `to_user_id` uuid
- `kiss_count` int not null default 0
- `hug_count` int not null default 0
- `redeemed_at` timestamptz default now()
- `note` text

#### `ai_image_usage_daily`
- `id` uuid pk
- `space_id` uuid not null
- `user_id` uuid not null
- `usage_date` date not null
- `count` int not null default 0
- unique (`space_id`, `user_id`, `usage_date`)

### 4.2 索引建议
- `recipes(space_id, updated_at desc)`
- `orders(space_id, status, created_at desc)`
- `reward_ledger(space_id, redeemed_at desc)`
- `space_members(user_id, status)`

## 5. 权限与安全

### 5.1 行级安全（RLS）策略
- 前提：所有业务表必须含 `space_id` 或可通过外键追踪到 `space_id`
- 读权限：仅 `space_members.status='active'` 的成员可读
- 写权限：仅 active 成员可写，且按角色约束关键操作

### 5.2 角色策略
- `owner`：空间设置、成员管理、删除关键资源
- `admin`：管理菜谱与订单，不能删除空间
- `member`：创建点菜、查看/使用菜谱、登记兑现

### 5.3 资源安全
- 上传图片限制：
  - 后缀：jpg/png/webp
  - 大小：<= 5MB
  - 服务端二次校验 MIME
- AI 生成内容需记录审计字段（触发人、时间、prompt 摘要）

## 6. API 设计（Route Handlers）

### 6.1 鉴权
- 所有 `/api/*` 需校验当前用户会话
- 未登录返回 `401`
- 无空间权限返回 `403`

### 6.2 核心接口
1. `POST /api/spaces`
- 创建空间
- body: `{ name: string }`

2. `POST /api/spaces/:spaceId/invitations`
- 生成邀请链接（或邀请码）

3. `POST /api/recipes`
- 新建菜谱
- body: `{ spaceId, title, description, durationMinutes, difficulty, tags, steps[] }`

4. `PATCH /api/recipes/:id`
- 更新菜谱与步骤

5. `POST /api/recipes/:id/cover/upload`
- 上传封面图（返回 URL）

6. `POST /api/recipes/:id/cover/generate`
- AI 生成封面图
- body: `{ prompt: string }`
- 校验日额度后调用 OpenAI Images API

7. `POST /api/orders`
- 发起点菜
- body: `{ spaceId, recipeId, note, expectedDate, kissCount, hugCount }`

8. `PATCH /api/orders/:id/status`
- 更新状态
- body: `{ nextStatus: 'accepted'|'cooked'|'redeemed' }`
- 必须按状态机合法迁移

9. `POST /api/orders/:id/redeem`
- 写入兑现流水并置订单为 `redeemed`
- body: `{ fromUserId?, toUserId?, kissCount, hugCount, note? }`

10. `GET /api/dashboard?spaceId=...`
- 返回首页聚合数据（待处理订单、最近菜谱、近期账本）

## 7. 状态机设计（订单）

### 7.1 状态定义
- `requested`：已发起点菜
- `accepted`：有人接单
- `cooked`：菜已完成
- `redeemed`：亲亲/抱抱已兑现

### 7.2 迁移规则
- 仅允许：
  - `requested -> accepted`
  - `accepted -> cooked`
  - `cooked -> redeemed`
- 禁止跳跃迁移与回退迁移

### 7.3 幂等与一致性
- 重复提交同一状态更新应返回当前状态，不重复写流水
- `redeem` 逻辑用事务：
  1. 校验订单当前为 `cooked`
  2. 插入 `reward_ledger`
  3. 更新 `orders.status='redeemed'`

## 8. 前端实现要点

### 8.1 页面组件
- 首页：`TodayCard`、`PendingOrders`、`RecentRecipes`
- 菜谱：`RecipeForm`、`StepEditor`、`CoverSelector`
- 点菜：`OrderComposer`、`OrderStatusTimeline`
- 账本：`LedgerTable`、`RedeemModal`

### 8.2 设计系统（Token）
- 使用 CSS Variables 管理色彩与阴影
- 统一圆角、边距、动效时长（例如 `120ms`, `220ms`）

### 8.3 移动优先
- 底部主操作栏固定
- 长表单分段折叠
- 图片先展示低清占位

## 9. 可观测性与日志
- API 请求日志：`request_id` + `user_id` + `space_id`
- 错误追踪：Sentry（可选）
- 关键事件埋点：
  - `recipe_created`
  - `order_requested`
  - `order_redeemed`
  - `cover_generated_ai`

## 10. 测试策略

### 10.1 单元测试
- 状态机迁移函数
- 奖励数值校验（非负、总和合理）
- 权限判定函数

### 10.2 集成测试
- 订单从 `requested` 到 `redeemed` 完整流程
- 非成员访问 API 被拒绝
- AI 封面额度达到上限后的拒绝逻辑

### 10.3 E2E（可选）
- 登录 -> 新建菜谱 -> 发起点菜 -> 完成兑现

## 11. 部署与环境变量
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `OPENAI_API_KEY`
- `OPENAI_IMAGE_MODEL`

## 12. 开发里程碑（与 PRD 对齐）
1. Week 1：项目骨架 + Auth + Space/RLS
2. Week 2：Recipe + Upload + Detail Steps
3. Week 3：Order State Machine + Ledger
4. Week 4：AI Cover + UI Polish + QA + Deploy

## 13. 风险与对策
- 风险：多人空间带来权限复杂度上升
- 对策：统一 `space_id` + RLS + 角色中台函数

- 风险：AI 图生成功能被高频调用导致成本波动
- 对策：日额度 + 后台统计 + 开关控制

- 风险：移动端编辑步骤体验差
- 对策：步骤编辑器采用分段式、自动草稿保存

## 14. 默认额度策略
- AI 封面额度：每个用户每天 10 次（按 space+user+date 计数）
- 超额返回 HTTP 429 与友好提示文案
- 每日 00:00 按数据库日期自然重置（无需定时任务）
