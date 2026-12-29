# 鲁汶大学上海校友会 · 活动操作台

把「听报告的大会」改成「能认识人的聚会」所需的最小可用系统。

- **不花钱**：GitHub Pages + Vercel + Neon，全部免费额度
- **不止单机**：线上版数据在云数据库，多人同时报名不会撞号；也支持纯浏览器离线模式
- **不止开发者能用**：非技术志愿者按 [docs/roles/](docs/roles/) 的手册操作即可

<img src="docs/print/demo-card.png" alt="一页纸操作卡" width="760">

## 一页纸看懂（先看这个）

3 分钟能看到全部。打印版：[docs/演示操作卡.pdf](docs/演示操作卡.pdf)

| 时间 | 做什么 | 一句话 |
|---|---|---|
| 0:00 | 打开线上地址 | 「自己写的，数据在云上，三十人同时报名不会撞号」 |
| 0:30 | 活动 → 智能导入 → 贴活动行链接 | 「日期地点人数票价全自动填好了」 |
| 1:45 | 手机扫码报名 | 「名片当场生成，可存通讯录」 |
| 2:30 | 后台 → 待确认 → 确认 | 「确认后才进名帖墙，防止无效数据」 |
| 3:00 | 数据页 | 「谁在找什么、谁能帮什么，一眼看到」 |

> 线上默认打开的是**预览环境**（slug `preview`），随便点、数据随时清空。
> 正式数据在 `2027-shanghai`，采纳后再切换（命令见 [docs/20-上线记录.md](docs/20-上线记录.md)）。
> 内部排练用 `?event=demo`，演示完跑 `npm run sandbox reset demo`。

## 给理事会 / 志愿者：这套东西的来龙去脉

完整两页说明：[docs/采纳说明.pdf](docs/采纳说明.pdf)　｜　Markdown 源：[docs/21-给校友会的说明.md](docs/21-给校友会的说明.md)

**它是校友建议的产物**：群里提到的每个痛点，在这一版里都有对应的东西。

| 当时说的 | 现在的样子 |
|---|---|
| 演讲太长 | 闪电分享 8 人 × 3 分钟 + 圆桌，流程模板与主持稿在 docs/ |
| 破冰靠缘分 | 名帖墙按行业/需求筛、需求墙、换桌算法避开熟人圈 |
| 名帖没标签 | 报名即采集行业/关键词/需求，名片自动带 |
| 亲子没安排 | 报名收儿童人数 + 亲子区方案 |
| 等餐太久 | 餐前置，用换桌填等待 |
| 建议没人管 | 建议区：分类、计数、状态、组织者必须回复 |
| 志愿者有限 | 微志愿清单、活动一键导入、后台手动录赞助 |
| 赞助门槛高 | 20 档、50 元起、自动给权益 |
| 信息不透明 | 数据页对所有人开放，只给聚合数字 |

**需要决定的三件事**：① 要不要用 ② 谁一起维护 ③ 默认海报风格（8 选 1，附对照图）。

**现在线上是预览环境**（右上角有标记），随便测，数据随时清空，不影响正式数据。

## 语言 / Language

界面支持中英文切换（右上角 `中文 / EN`），也可以直接用链接指定：

```
https://jeffeehsiung.github.io/leuven-alumni/?lang=en
```

- 浏览器语言不是中文时**默认英文**，国际校友打开就是英文
- 选择记在 localStorage，`?lang=` 会同步到地址栏，方便分享
- 海报有**独立的英文模板**：默认招呼语、`12 June 2027 · Fri`、`CHECK-IN / START / END`、
  `ORGANISED BY`、更大的英文标题排版；活动名与地点优先用后台填的英文版本

> 覆盖范围：**全部页面**——概览、活动、报名、名帖墙、名片、需求板、数据、
> 建议区、签到、换桌、记账、后台（含批量导入、名录健康度、赞助跟进、危险区）、海报。
> 唯一保留原文的是用户自己填写的内容（人名、公司、活动名、需求描述）。
>
> **标签存储只有一份**（中文常量），英文是展示层翻译。中英用户在匹配与筛选上完全互通，
> 不会因为一个人填中文、一个人填英文就被拆成两类。
>
> 活动名与地点也能显示英文：后台「活动设置」里填 **活动名称（English）** 与 **地点（English）**，
> 英文模式就会用这两个值（留空则用中文）。

## 线上地址

| 用途 | 地址 |
|---|---|
| 前端（GitHub Pages） | https://jeffeehsiung.github.io/leuven-alumni/ |
| API（Vercel Serverless） | https://leuven-alumni-iota.vercel.app |
| 数据库（Neon PostgreSQL） | 见 [docs/20-上线记录.md](docs/20-上线记录.md) |

本地：`npm run preview` → http://localhost:4173
一键体检：`node scripts/healthcheck.mjs`

## 快速开始

```bash
npm install
npm run dev      # 本地开发，默认 http://localhost:5273
npm run hooks:install  # 一次性：启用 .githooks（push 前自动跑 verify）
npm run verify   # 类型 + 单测 + 导入器测试 + 构建
npm run gen:canonical  # 改完英文译法后同步服务端映射
npm run gen:types      # 改完 db/schema.sql 后重新生成 TS 类型
npm run build    # 生产构建（不含测试），产物在 dist/
npm test         # 121 个单元测试（vitest）
npm run test:server  # 7 个导入器单测（node:test，不联网）
npm run preview  # 预览构建结果，http://localhost:4173
```

## 架构

```
presentation  src/pages, src/ui.tsx          渲染
application   src/app/{store,selectors}.ts   用例 + 派生数据
domain        src/domain/{models,config,     纯函数，无副作用
                        validation,seating}
infrastructure src/data/{repository,          可替换适配器
                        localRepository,
                        memoryRepository,csv}
```

- 仓储端口 + 适配器：换存储不改业务代码（`src/data/repository.ts`）
- 换桌用策略模式：`DiversitySeatingStrategy implements SeatingStrategy`
- 品牌类型：`ParticipantId` / `RegistrationCode` 编译期不可混用
- 全只读模型 + 不可变快照
- 零 `any`，零魔法数字（全部集中在 `src/domain/config.ts`）

详见 [docs/12-架构设计.md](docs/12-架构设计.md)。

## 数据库（已接通）

![ERD](db/erd.png)

- Schema：[db/schema.sql](db/schema.sql) —— 7 个枚举、6 张表、5 个视图、GIN 索引、GDPR 匿名化函数
- API：[server/index.mjs](server/index.mjs) —— node:http + pg，事务内全量替换一届活动的数据
- 适配器：`src/data/httpRepository.ts`（默认仍走 localStorage）

```bash
createdb leuven_alumni
psql -d leuven_alumni -f db/schema.sql
psql -d leuven_alumni -f db/seed.sql

npm run server    # http://localhost:8787
npm run dev:http  # 前端以 Postgres 为数据源
```

设计取舍见 [db/README.md](db/README.md)，接入细节见 [docs/12-架构设计.md](docs/12-架构设计.md)。

`dist/` 是纯静态文件，可以直接拖到 Netlify / Vercel / Cloudflare Pages / GitHub Pages，或者放进任何一台服务器。

## 十二个页面

| 页面 | 解决的问题 |
|---|---|
| **概览** | 报名、签到、行业分布、筹备健康度一屏看完 |
| **报名** | 姓名/届别/**微信号（必填，不公开）**/邮箱 + 行业 + 职位 + 公司阶段 + 创始人/创业想法 + 四维兴趣 + 需求 + 贡献意愿 + 授权 |
| **名帖墙** | 按行业/需求筛选，现场用手机就能找对的人 |
| **活动** | 活动中心：即将到来 / 往届回顾（百度网盘）/ 报名 / **智能导入** / **海报生成** / 赞助 / 反馈 / 校友发起 |
| **后台 → 批量导入校友** | 粘贴微信群备注 → 解析成表格 → 导入名录 |
| **概览 → 认领我的资料** | 本人认领名录里的占位行，补微信号（`?claim=1` 可直接打开） |
| **记账** | 收支流水、分类汇总、结余、导出 CSV（财务视角） |
| **电子名片** | 自动生成名片 + **自己编辑资料** + 匹配推荐 + 筛选找人 + vCard 导出 + 面对面模式 |
| **需求墙** | 白板的电子版，支持「我能帮」响应 |
| **数据** | 需求分布、同需求的人、兴趣热度、行业分布（全角色可见，仅聚合数据） |
| **建议区** | 意见有地方去：分类、计数、状态、组织者回复闭环 |
| **现场签到** | 搜名字或编号，一键签到，实时进度 |
| **换桌分组** | 贪心算法，避开同行业扎堆、同公司同桌、重复碰面 |
| **后台** | 活动设置、CSV/JSON 导出、备份导入、清空演示数据 |

## 数据与隐私

两种运行模式，同一个前端：

| 模式 | 数据在哪 | 谁能看到 | 适用 |
|---|---|---|---|
| **在线版**（当前线上） | PostgreSQL（Neon） | 所有人看到同一份 | 正式使用 |
| 单机版 | 浏览器 localStorage | 只有这台设备 | 离线演示、没网的时候 |

线上版的关键设计：

- 报名**提交即入库**，多人同时填不会互相覆盖（数据库行锁分配编号）
- 联系方式默认**不展示**，本人勾选授权后才公开
- 每个人只能看到自己授权过的字段，聚合数据（数据页）不含任何联系方式
- 「后台 → 导出 CSV / JSON」随时可导出备份
- 沙盒活动 `?event=demo` 用来演示，不碰正式数据

## 演示数据

沙盒/单机模式首次会载入 12 位虚构校友，右上角有「演示数据」标记。
线上正式库当前是**空的**（0 位校友，1 场活动）。

## 手册

| 文档 | 给谁看 |
|---|---|
| [DEVELOPER.md](DEVELOPER.md) | 下一个接手代码的人 |
| [docs/roles/](docs/roles/) | 管理者（含财务/IT/对外）/ 校友 / 观望中（非技术，按任务写） |
| [docs/16-上线部署手册.md](docs/16-上线部署手册.md) | 从零把整套跑上线 |
| [docs/17-密钥与账号管理.md](docs/17-密钥与账号管理.md) | 账号、密钥、权限、交接 |
| [docs/18-协作与权限.md](docs/18-协作与权限.md) | 怎么开放贡献、分支保护、Review 成本 |
| [docs/19-新人任务清单.md](docs/19-新人任务清单.md) | 12 个可认领的任务（已同步为 GitHub Issues） |
| [docs/20-上线记录.md](docs/20-上线记录.md) | 线上地址、每个配置在哪、发布流程、沙盒、监控 |
| [docs/21-给校友会的说明.md](docs/21-给校友会的说明.md) | 给理事会/志愿者的说明（采纳了哪些建议、要决定什么） |

对外材料（可直接转发）：

| 文件 | 用途 |
|---|---|
| [docs/采纳说明.pdf](docs/采纳说明.pdf) | 两页说明，给理事会 |
| [docs/演示操作卡.pdf](docs/演示操作卡.pdf) | 一页纸演示脚本，给志愿者 |
| [docs/海报风格对照.pdf](docs/海报风格对照.pdf) | 8 种海报风格，投票用 |
| [docs/print/wechat-message.txt](docs/print/wechat-message.txt) | 微信群可直接粘贴的一段话 |

## 部署与自动化

| 文件 | 作用 |
|---|---|
| `.github/workflows/deploy.yml` | push 到 main 自动构建并发布到 GitHub Pages |
| `.github/workflows/notify.yml` | 每天北京时间 10:00 推送企业微信群提醒 |
| `scripts/wecom.mjs` | 企业微信群机器人 CLI，支持 `--dry-run` |
| `scripts/smoke.mjs` | 无头浏览器冒烟测试 + 截图 |
| `scripts/audit.mjs` | 全站审计：3 个角色 × 全部标签页，收集错误/溢出 |
| `scripts/e2e-flows.mjs` | 主流程回归：报名→名帖墙→改资料→确认→签到→换桌→记账 |
| `scripts/e2e-directory.mjs` | 名录→报名带出→提交全链路 |
| `scripts/e2e-edge.mjs` | 边界：空字段活动出海报、导出 CSV |
| `scripts/e2e-claim.mjs` | 认领流程：导入占位 → 认领 → 补微信号 |
| `scripts/e2e-patch.mjs` | 验证前端走 `/api/patch` 单行写入 |
| `scripts/install-hooks.mjs` | 启用 `.githooks`（push 前跑 verify） |
| `scripts/qa.mjs` | 主流程自动化测试（19 项断言） |
| `scripts/qa2.mjs` | 角色边界自动化测试（11 项断言） |

企业微信群机器人配置见 [docs/10-免费上线指南.md](docs/10-免费上线指南.md)。

## 路线图

- **v0.2** 在线报名（Supabase / Cloudflare D1）+ 每人专属二维码
- **v0.3** 企业微信群机器人：报名提醒、倒计时、现场分组推送
- **v0.4** 会后自动匹配：需求墙 × 名册 → 生成对接建议
- **v1.0** 微信小程式（需国内主体 + ICP 备案，代码可提前准备）

## 目录

```
src/
  App.tsx            导航与布局
  store.ts           状态、localStorage、种子数据
  seating.ts         换桌算法
  csv.ts             导出
  taxonomy.ts        行业与需求标签体系
  pages/             12 个页面
docs/                P0 文档包（流程、主持稿、SOP、赞助、亲子、微志愿、贡献与建议）
```

## 作者备注

这个项目由 AI agent 在 2026-12-05 生成，用于回应校友群里的那场讨论。
代码结构刻意保持简单：没有路由库、没有状态库、没有 UI 框架，任何一位会一点前端的校友都能在半小时内接手。
