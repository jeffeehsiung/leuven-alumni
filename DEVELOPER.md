# 开发者手册

> 给下一个接手的人。假设你会 JS/TS，但没参与过这个项目。
> 30 分钟能跑起来，半天能改一个功能。

## 1. 这是什么

校友会活动管理工具。一个 React 单页应用 + 一个 300 行的 Node API + PostgreSQL。

```
浏览器 ──React──> AppStore ──Repository──> localStorage（默认）
                                      └──> HTTP ──> server/index.mjs ──> PostgreSQL
```

**默认不连后端也能跑**（数据在浏览器里）。连了后端就变成多人共享。

## 2. 跑起来

```bash
npm install
npm run dev            # http://localhost:5273，本地存储模式

# 完整模式（需要 Postgres）
createdb leuven_alumni
psql -d leuven_alumni -f db/schema.sql
npm run server         # :8787
npm run dev:http       # 前端连 Postgres
```

其他命令：

| 命令 | 作用 |
|---|---|
| `npm run build` | `tsc --noEmit` + 打包到 `dist/` |
| `npm test` | 49 个单元测试（vitest，无浏览器） |
| `npm run preview` | 预览构建产物 :4173 |
| `node scripts/qa.mjs` | 端到端主流程（需先 preview） |
| `node scripts/qa2.mjs` | 角色边界 |

## 3. 目录

```
src/
  domain/      纯逻辑，不 import React
    config.ts     所有枚举、权重、限额、默认值（唯一配置源）
    models.ts     全只读实体
    ids.ts        品牌类型（ParticipantId / RegistrationCode）
    validation.ts 返回 Result，不抛异常
    matching.ts   匹配打分
    seating.ts    换桌算法（策略模式）
  data/        基础设施适配器
    repository.ts    端口（异步）
    localRepository / memoryRepository / httpRepository
    createRepository 工厂（按 VITE_DATA_SOURCE 选）
    seed / migrate / csv / vcard / notify
  app/
    store.ts      AppStore + useApp / useStoreStatus
    selectors.ts  派生数据（Map 索引、统计、容量、账本）
    roles.ts      角色切换（演示用，生产应换成后端会话）
  pages/      11 个页面，只渲染
  ui.tsx      通用组件
server/index.mjs   REST API（node:http + pg）
db/schema.sql      PostgreSQL DDL
docs/              业务文档 + 角色手册
```

依赖方向严格单向：`pages → app → domain ← data`。domain 不认识 React，也不认识网络。

## 4. 几个必须知道的约定

1. **不写魔法值**。所有常量在 `domain/config.ts`。加一个需求类型，只改那里，TS 会提醒你补全 `Record`。
2. **实体全 `readonly`**。改状态 = 造新对象，React 靠引用比较判断更新。
3. **失败用 `Result`**，不用抛异常。`if (!r.ok) return` 后 TS 自动窄化。
4. **数字类型的 ID 用品牌类型**，`ParticipantId` 和 `SuggestionId` 编译期不可混用。
5. **页面不计算**。统计、排序、索引都在 `selectors.ts`。

## 5. 状态机（改动前先读这段）

**报名**：`pending` → 管理员确认 → `confirmed` → 签到
满员时直接进 `waitlisted`，不可进名帖墙；`rejected` 保留记录不删除。

**活动**：`proposed`（校友发起）→ 审批 → `upcoming` → 活动结束 → `past`（带回顾）

**赞助**：`new` → `contacted` → `confirmed` → `paid`

**建议**：`待处理` → `计划中` / `已采纳` / `暂不采纳`，每条都要有 `reply`。

## 6. 关键算法

| 算法 | 位置 | 复杂度 | 说明 |
|---|---|---|---|
| 匹配打分 | `domain/matching.ts` | O(T) | T = 兴趣标签数，≤ 35；权重在 config |
| 换桌 | `domain/seating.ts` | O(R·N·T·s) | 贪心 + 确定性随机 |
| 编号分配 | `server/index.mjs` + SQL | O(1) | `next_participant_code()` 行锁 |
| 快照冲突 | `events.rev` | O(1) | 乐观锁，失败返回 409 |
| 统计 | `app/selectors.ts` | O(N) | 单次遍历，不建中间数组 |

## 7. 常见任务

**加一个报名字段**
1. `domain/models.ts` 加字段（readonly）
2. `domain/config.ts` 加限额/选项
3. `domain/validation.ts` 校验
4. `data/seed.ts` 给种子数据补值
5. `data/migrate.ts` 给旧数据补默认值
6. `pages/Register.tsx` 加输入
7. `db/schema.sql` 加列（`alter table ... add column if not exists`）
8. `server/index.mjs` 的 `PARTICIPANT_INSERT` 和 `participantParams` 同步
9. `data/csv.ts` 加列

编译器会帮你找出漏掉的地方。

**加一个页面**：`pages/` 新建 → `App.tsx` 加 tab → `config.ts` 的 `TabId` 与 `ROLE_TABS` 里授权。

**改匹配权重**：只改 `MATCH_WEIGHTS`，跑 `npm test`。

## 8. 测试

- 单测覆盖领域逻辑与 store 用例（49 个），不需要 DOM。
- `scripts/qa*.mjs` 是真实浏览器点击，改 UI 后跑一遍。
- 每次改完：`npm run build && npm test`。

## 9. 部署

见 [docs/16-上线部署手册.md](docs/16-上线部署手册.md)。
最短路径：GitHub Pages（前端）+ Fly.io（API）+ Neon（Postgres）。

## 10. 已知限制

| 限制 | 影响 | 解法 |
|---|---|---|
| 角色是前端开关 | 改 localStorage 就能当会长 | 接 Supabase Auth / JWT + RLS |
| 快照全量写入 | 300 人以内没问题，上千人变慢 | 改成增量 API |
| 照片走网盘 | 依赖百度网盘 | 换 Cloudflare R2 |
| 前端无路由 | 不能深链接到某个页面 | 加 react-router |
| 没有邮件 | 报名者收不到确认 | 接 Resend（代码已留接口） |

## 11. 找谁

- 业务问题：会长 / 管理者
- 部署与数据：IT
- 代码：见 Git 提交记录
