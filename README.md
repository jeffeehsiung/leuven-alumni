# 鲁汶大学上海校友会 · 活动操作台

把「听报告的大会」改成「能认识人的聚会」所需的最小可用系统。

纯前端，无后端，数据只存在你自己的浏览器里，不需要服务器、不需要域名、不涉及个人信息出境。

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
npm run build    # 生产构建（含 tsc --noEmit），产物在 dist/
npm test         # 58 个单元测试（vitest，无需浏览器）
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
| **报名** | 采集行业 + 职位 + 公司阶段 + 创始人/创业想法 + 四维兴趣 + 需求 + 贡献意愿 + 授权 |
| **名帖墙** | 按行业/需求筛选，现场用手机就能找对的人 |
| **活动** | 活动中心：即将到来 / 往届回顾（百度网盘）/ 报名 / 赞助 / 反馈 / 校友发起活动 |
| **记账** | 收支流水、分类汇总、结余、导出 CSV（财务视角） |
| **电子名片** | 自动生成名片 + 匹配推荐 + 筛选找人 + vCard 导出 + 面对面模式 |
| **需求墙** | 白板的电子版，支持「我能帮」响应 |
| **数据** | 需求分布、同需求的人、兴趣热度、行业分布（全角色可见，仅聚合数据） |
| **建议区** | 意见有地方去：分类、计数、状态、组织者回复闭环 |
| **现场签到** | 搜名字或编号，一键签到，实时进度 |
| **换桌分组** | 贪心算法，避开同行业扎堆、同公司同桌、重复碰面 |
| **后台** | 活动设置、CSV/JSON 导出、备份导入、清空演示数据 |

## 数据与隐私

- 所有数据保存在浏览器 `localStorage`，键名 `leuven-alumni-ops-v1`
- 不上传、不联网、不需要账号
- 联系方式默认**不展示**，必须由本人勾选授权
- 「后台 → 导出 CSV」可随时导出，用于 Excel 统计或做名帖
- 正式启用前请先「后台 → 清空演示数据」

> ⚠️ 浏览器数据是**单机**的。多人同时用，需要每台设备各自录入，或由一位志愿者统一录入后导出备份分发。
> 如果要做成「大家扫码自己填」的在线版，见下方路线图。

## 演示数据

首次打开会载入 12 位虚构校友（姓名为示例），右上角有「演示数据」标记。
点「后台 → 清空演示数据」即可清空。

## 手册

| 文档 | 给谁看 |
|---|---|
| [DEVELOPER.md](DEVELOPER.md) | 下一个接手代码的人 |
| [docs/roles/](docs/roles/) | 会长 / 管理者 / 财务 / IT / 校友 / 观察者（非技术，按任务写） |
| [docs/16-上线部署手册.md](docs/16-上线部署手册.md) | 从零把整套跑上线 |
| [docs/17-密钥与账号管理.md](docs/17-密钥与账号管理.md) | 账号、密钥、权限、交接 |
| [docs/18-协作与权限.md](docs/18-协作与权限.md) | 怎么开放贡献、分支保护、Review 成本 |
| [docs/19-新人任务清单.md](docs/19-新人任务清单.md) | 12 个可认领的任务（已同步为 GitHub Issues） |

## 部署与自动化

| 文件 | 作用 |
|---|---|
| `.github/workflows/deploy.yml` | push 到 main 自动构建并发布到 GitHub Pages |
| `.github/workflows/notify.yml` | 每天北京时间 10:00 推送企业微信群提醒 |
| `scripts/wecom.mjs` | 企业微信群机器人 CLI，支持 `--dry-run` |
| `scripts/smoke.mjs` | 无头浏览器冒烟测试 + 截图 |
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
  pages/             七个页面
docs/                P0 文档包（流程、主持稿、SOP、赞助、亲子、微志愿、贡献与建议）
```

## 作者备注

这个项目由 AI agent 在 2026-12-05 生成，用于回应校友群里的那场讨论。
代码结构刻意保持简单：没有路由库、没有状态库、没有 UI 框架，任何一位会一点前端的校友都能在半小时内接手。
