[English](README.md) | 中文

# Love Recipe

面向情侣/家庭的私密菜谱与“爱意账本”Web 应用。

## 技术栈
- Next.js (App Router) + TypeScript + Tailwind CSS
- Supabase (Auth, Postgres, Storage)
- OpenAI Images API（用于菜谱封面生成）

## 里程碑 1（已完成）
- 项目结构与温暖风格的剪贴簿 UI 基础
- Magic Link 登录认证接口
- Space/Member 领域 API
- Recipe/Order/Ledger 核心 API
- 含 RLS 策略的 SQL 迁移

## 里程碑 2（菜谱功能已完成）
- 菜谱列表页
- 含步骤编辑器的菜谱创建表单
- 菜谱详情页
- 菜谱编辑页
- 封面操作（AI 生成 / URL 更新）

## 里程碑 3（点单 + 账本基础已完成）
- 点单看板 UI（创建、接单、已做、兑换）
- 账本页面（展示真实已兑换记录）
- 设置页 UI（创建空间、通过邀请码加入、生成邀请）
- 首页仪表盘使用实时空间数据

## 里程碑 4（上传 + 成员管理基础已完成）
- Supabase Storage 签名上传 API
- 菜谱封面文件选择上传流程（签名 URL）
- 设置页成员面板（成员列表、角色更新、移除成员）
- 新增迁移：同一空间内成员资料可见性 RLS

## 本地启动
1. 复制 `.env.example` 为 `.env.local` 并填写变量。
2. 安装依赖：`npm install`
3. 启动开发服务：`npm run dev`
4. 在你的 Supabase 项目执行 SQL 迁移：
   - 运行 `supabase/migrations/202602280001_init.sql`
   - 运行 `supabase/migrations/202602280002_users_member_visibility.sql`
5. 创建存储桶（名称来自 `SUPABASE_STORAGE_BUCKET`，默认：`recipe-media`）
   - 将存储桶设置为 Public（MVP 阶段用于简化图片渲染）
6. 配置 Supabase Auth URL
   - `Authentication -> URL Configuration -> Site URL` 设置为 `http://localhost:3000`
   - 添加回调地址：`http://localhost:3000/auth/callback`

## 已包含 API 接口
- `POST /api/auth/magic-link`
- `POST /api/auth/signout`
- `GET|POST /api/spaces`
- `POST /api/spaces/join`
- `POST /api/spaces/:spaceId/invitations`
- `GET /api/spaces/:spaceId/members`
- `PATCH|DELETE /api/spaces/:spaceId/members/:memberUserId`
- `GET|POST /api/recipes`
- `GET|PATCH /api/recipes/:id`
- `POST /api/recipes/:id/cover/upload`
- `POST /api/recipes/:id/cover/generate`
- `POST /api/storage/signed-upload`
- `GET|POST /api/orders`
- `PATCH /api/orders/:id/status`
- `POST /api/orders/:id/redeem`
- `GET /api/ledger?spaceId=...`
- `GET /api/dashboard?spaceId=...`

## 下一步实现建议
1. 增加头像/资料编辑，以及更丰富的成员元数据。
2. 增强状态流转与 RLS 边界场景的校验和测试。
3. 增加图片占位图生成与缓存策略。
4. 在所有表单上统一乐观更新与 toast 反馈体验。
