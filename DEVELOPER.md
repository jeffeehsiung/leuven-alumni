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

## 7.5 活动导入：边界与扩展

「智能导入」不是官方 API，是读公开页面里的结构化数据。所以它有一组明确的边界，
改之前先读这一节。

### 现状

| 平台 | 数据来源 | 稳定性 | 拿到什么 |
|---|---|---|---|
| 活动行 huodongxing.com | 页面内 `var ativityJson = {...}` | 中（对方改版会断） | 标题 / 起止时间 / 地址 / 人数 / 票价 / 已报名 |
| Glue Up app.glueup.cn | schema.org 微数据 `itemprop` | 较高（标准格式） | 标题 / 起止时间 / 地址 / 简介 |

### 硬边界（不要随便放开）

1. **域名白名单**。`HOST_INDEX` 只放了 4 个 host。如果允许任意 URL，这个接口
   就成了 SSRF 跳板：别人能用它探测你的内网（`http://169.254.169.254`、
   `http://localhost:5432`）。
2. **12 秒超时 + 800KB 截断**。防止被大页面拖死。
3. **只读公开页面，不带任何 cookie**。所以抓不到需要登录的内容。
4. **不做批量采集**。只用于导入自己主办/参与的活动，一次一个。
5. **识别结果必须人工确认**。导入只填表，`createEvent` 才写库。

### 加一个平台的三个步骤

```
server/importers/<platform>.mjs   ← 新文件，导出 { id, label, hosts, extract(html) }
server/importers/index.mjs        ← ADAPTERS 数组里加一行
server/importers/<platform>.test.mjs ← 用保存下来的 HTML 片段做单测
```

`server/index.mjs` 不需要改（开闭原则）。接口只有四个字段：

```js
{ id, label, hosts: string[], extract(html) => Draft }
```

### 复杂度

| 操作 | 时间 | 空间 | 说明 |
|---|---|---|---|
| host 匹配 | O(1) | O(1) | Map 索引，4 个 host |
| 抓取 | 网络 | O(n) | n ≤ 800KB |
| extract | O(n) | O(1) 额外 | 单次正则扫描；match 到的片段除外 |
| 整体 | O(n) | O(n) | 一次请求一次解析 |

### 数据可能出错的地方

- 活动行：`ativityJson` 是内联 JS 对象，理论上可能不是合法 JSON（我们 catch 后回退到 og 标签）
- Glue Up：`itemprop="name"` 会出现多次（主办方、赞助商、场地），现在取第一个，
  场地名可能不准；`streetAddress` 是可靠的
- 两边都拿不到的价格：留空，让用户填

## 7.6 活动海报

入口：活动 → 打开一场活动 → 「生成海报」。

### 实现方式

Canvas 2D 直接绘制，不用 html2canvas：

- 导出 PNG 是确定性的，所见即所得
- 文字换行、字重、留白都能精确控制
- 一份绘制代码同时服务预览和下载

```
src/domain/poster.ts          样式定义 + renderPoster（纯绘制，可预览/可导出）
src/components/PosterStudio.tsx  弹窗：切风格、下载、复制链接
```

### 加一种风格

在 `POSTER_STYLES` 里加一个对象即可，不需要改渲染逻辑：

```ts
{
  id: 'mono', name: '单色',
  ink: '#111', mutedInk: '#666', accent: '#111',
  displayFont: SANS, bodyFont: SANS, qrInverted: false,
  background(ctx, w, h) { ... },   // 背景层
  decoration?(ctx, w, h) { ... },  // 装饰层（可选）
}
```

### 品牌色从哪来

`src/domain/brand.ts` 的 `KU_LEUVEN` 取自
[jeffeehsiung/kuleuven-templates](https://github.com/jeffeehsiung/kuleuven-templates)
的 `definitions.tex`——那份论文/海报模板里已经定义好了学校标准色：

| Token | 色值 | 用途 |
|---|---|---|
| `blue` | `#00407a` | 主蓝 |
| `dark` | `#123c75` | 页头色块 |
| `bright` | `#52bdec` | 强调线 |
| `bg` | `#1d8db0` | 辅助青蓝 |
| `light` | `#f0f7fa` | 页面底色 |

海报里的「鲁汶蓝」风格就是这套色 + 顶部深蓝色块。

### 外部设计资源怎么用（许可证查过了）

| 仓库 | 是什么 | 许可证 | 能用吗 |
|---|---|---|---|
| `Leonxlnx/taste-skill` | 给 AI agent 的 SKILL.md 集合 | 见仓库 | 当设计规范参考，不引入运行时 |
| `madebymustafa/design-taste` | 24 个 agent skills（MIT），10 种风格身份 | **MIT** | ✅ 可参考/改编，**需保留署名** |
| `jamescantco-de/taste-as-code` | 1342 个从 refero.design 抓下来的 DESIGN.md | **无 LICENSE** | ❌ **不要复制** |

`taste-as-code` 的问题有两层：

1. **没有 LICENSE** = 默认「保留所有权利」，复制进项目属于侵权
2. 内容本身是从**别人的品牌网站**抓的设计系统（A24、a16z…），这些是第三方品牌资产

`design-taste` 是 MIT，可以用，但它的价值是**风格分类学**（editorial-minimal、quiet-luxury、retro-print…），
不是可直接引用的 CSS。正确做法是：读它的分类原则 → 落成我们自己的 `PosterStyle` 对象。

**当前项目没有复制任何外部代码或文案**，所以暂时不需要署名。
如果以后借鉴了 MIT 项目的内容，在文件头写一行来源即可。

### 关于 taste-skill

`github.com/Leonxlnx/taste-skill` 是**给 AI agent 的 SKILL.md 集合**，不是 CSS 框架，
不能 `<link>` 进来。正确用法是把它当设计规范：

- 界面的 soften/间距/圆角规则，已经体现在 `src/styles.css` 的 token 里
- 海报的配色、留白、单一强调色，被编码成 4 个 style 对象

如果以后要加风格，建议先按它的原则设计（少色、大留白、一个强调色），
再落成一个 style 对象，而不是引入运行时依赖。

### 海报上有什么

| 字段 | 来源 | 说明 |
|---|---|---|
| 招呼语 | `event.greeting` | Welcome to join our annual gathering |
| 活动名称 | `event.title` | 自动换行、按长度降字号 |
| 活动主题 | `event.theme` | 标题下的一行 |
| 日期 | `event.date` | 自动补「周几」，按北京时间 |
| 报到 / 开始 / 结束 | `checkInTime` `startTime` `endTime` | 三格时间条 |
| 详细地点 | `event.venue` | 最多两行 |
| 注意事项 | `event.notes` | 最多四行 |
| 着装 | `event.dressCode` | 一行 |
| 主办方 | `event.hostName` | 支持华东/华南/北京等不同分会 |
| 二维码 | 自动生成 | 指向 `?event=<slug>` |
| 赞助商 Logo | 已确认/已打款的赞助商 | 右上角，最多 4 个 |

尺寸 1080×1600（2:3），比 A4 略窄，微信朋友圈和打印都合适。

### 英文模板

`renderPoster(canvas, { lang: 'en' })` 时切换成英文排版：

| 差异 | 中文 | 英文 |
|---|---|---|
| 招呼语 | 留空则不显示 | 默认 `Welcome to our annual gathering` |
| 日期 | `2027 年 6 月 12 日 · 周六` | `12 June 2027 · Fri` |
| 时间条标签 | 报到 / 开始 / 结束 | `CHECK-IN` / `START` / `END`（大写） |
| 段落标签 | 注意事项 / 着装 | `NOTES` / `DRESS CODE`（大写 + 字距） |
| 主办 | 主办 | `ORGANISED BY` |
| 标题字号 | 按中文字数 | 按英文字符数（更长，字号更小） |
| 活动名/地点 | `title` / `venue` | `settings.eventNameEn` / `venueEn` 优先 |

组织方名称和公众号保持原样（品牌名不翻译）。

这些字段在「生成海报 → 补充信息」里改，改完自动存到活动上，下次打开还在。

### 风格怎么分配

两种模式，优先手动：

1. **创建者选过** → 存在 `events.posterStyle`，下次打开还是它
2. **没选过** → `autoStyleFor(活动 slug)`，用哈希稳定分配

用哈希而不是随机的原因：同一场活动每次打开必须是同一个风格，否则预览和发出去的对不上。
哈希保证「不同活动大概率不同，同一活动永远相同」。

### 赞助商 Logo

- 赞助通道在「活动 → 我要赞助」，表单里可以填 Logo 图片地址
- **只有状态为「已确认 / 已打款」的赞助商才会印上海报**（财务在后台推进状态）
- 海报上最多显示 4 个，放在右上角（放在正文中间会和简介打架）
- 图片用 `crossOrigin='anonymous'` 加载：跨域图会污染 canvas，导致 `toBlob` 抛错
- 对方服务器没给 CORS 头时，4 秒后放弃，**退化成公司名文字**，不会白屏

### 二维码

`qrcode` 包，**动态 import**，单独打成 ~26KB 的 chunk，只在打开海报时加载。
二维码内容 = 当前页面地址 + `?event=<slug>`，所以沙盒活动的海报会指向沙盒。

## 7.7 批量导入校友（微信群备注）

后台 → 批量导入校友。粘贴群成员备注，解析成表格，确认后一次性写入。

解析规则（`src/domain/roster.ts`）：

| 输入 | 解析结果 |
|---|---|
| `张伟 2012 半导体 华虹` | 姓名 / 届别 / 行业 / 公司 |
| `李雷-2015-生物医药-某某资本` | 同上（支持 `- | 、 ，` 分隔） |
| `12级 韩梅梅 微电子` | 届别补成 2012 |
| `王芳（2018级，人工智能）` | 括号当分隔符 |
| `jeffee 2020 多模態模型 jeffeehsiung` | 英文名 + 裸微信号（长的是号，短的是名） |
| `Jeffee Li 2019 AI jeffeehsiung` | 多个英文词时，长/带数字的当微信号 |

要点：

- 写入走 `/api/register`，所以编号仍由数据库行锁分配，不会撞号
- 导入的人是 `pending` 状态，需要在后台确认（和正常报名一致）
- 解析不出姓名的行会被丢弃；同名同届自动去重
- 姓名支持中文 2–4 字与英文/拼音；AI/CS/VC 这类缩写不算名字
- **解析结果必须人工过一眼**：公司名、行业都可能猜错

## 7.7.0 校友名录 vs 活动报名

```
people（PersonRecord）      一个人一份，跨活动
   │ 报名时带出姓名/行业/需求/兴趣
   ▼
participants（Participant） 一场活动一份，带 L-003 编号与状态
```

- 名录存在 `event_extras` 的固定行 `__directory`，不随活动切换
- 名录匹配：先 `wechat`（小写比较），没有微信号才退回 `name + cohort`
- 报名时 `wechat` **必填**（`LIMITS.wechat` 校验），但不对外展示
- 上千人必须有微信号，否则同名同届会被合并成一个人
- 报名成功后 `withPersonRecord()` 把资料写回名录
- 认领（`?claim=1`）走 `claimPerson()`，只写名录、不产生报名；`claimedAt` 标记已认领
- 改资料（`updateProfile`）同时更新报名记录与名录
- **不要在名录里存报名状态**：状态属于某一场活动，不是人

## 7.7.1 校友自助改资料

`store.updateProfile(id, patch)`，只允许改：关键词、需求类型/描述、职位、公司、行业、
兴趣、贡献意愿、三项可见性。**编号与状态不在 patch 里**。

改完会重建该校友在需求墙上的帖子（先删后建），所以「名片写什么，需求墙就是什么」。
走的是 `commit()` → 快照全量保存，和确认/拒绝报名同一条路径。

## 7.8 预览环境与正式数据

见 `docs/20-上线记录.md` 的「预览 vs 正式」。一句话：默认 slug 是 `preview`，
正式数据用 `2027-shanghai`，采纳后改 GitHub 变量再重新部署。

## 7.9 写入路径：行级 PATCH

**以前**：每次改动都 `PUT /api/snapshot` 整份快照，服务端 `delete` 全部再 `insert` 回去。
300 人时一次保存要 **30 秒**（300 条 INSERT 逐条往返 Neon），千人规模不可用。

**现在**：客户端用 `diffSnapshots(prev, next)` 算出变化，`POST /api/patch` 只发变化的行。

| 操作 | 之前 | 现在 |
|---|---|---|
| 改一个人的职位 | 30s（300 人全量重写） | **0.4–1.1s**（1 行） |
| 批量导入 1000 人 | 无法完成 | **1.9s**（10 次批量 upsert） |
| 网络负载 | 197KB / 次 | 约 1KB / 行 |

实现要点：

- 快照是不可变的，未改对象保持同一引用 → `===` 即可跳过，深比较只发生在变化项上
- 服务端按「实体+动作」分组，100 行一批做多行 upsert（`CHUNK = 100`）
- `rev` 仍是乐观锁，`/api/patch` 校验后 +1 并返回新 rev
- 服务端没有 `/api/patch`（旧部署）时自动回退到整份 PUT

## 7.10 管理员口令（演示用）

`ADMIN_PASSCODE` 环境变量，默认 `kuleuven`。

- 写操作（`PUT /api/snapshot`、`POST /api/patch`、`POST /api/import-url`）必须带
  `x-admin-passcode`，否则 401
- 报名 `POST /api/register` 是公开的，不需要口令
- 前端切到「管理者」视角时弹窗索要口令，存在 `sessionStorage`
- **这不是真正的认证**：口令是共享的，也没有用户概念。正式对外前要换成账号体系

## 7.11 构建 vs 类型检查（别再让测试拖垮部署）

`npm run build` 只检查 `src` 里**非测试**文件（`tsconfig.build.json` 排除 `*.test.ts`），
因为生产包根本不会打包测试。

之前 `tsc --noEmit` 把测试也算了进去，结果**一个测试文件的类型错误让 Vercel 部署挂了**。

| 命令 | 检查范围 | 用在哪 |
|---|---|---|
| `npm run build` | 生产代码 | Vercel / GitHub Pages 部署 |
| `npm run typecheck` | 生产代码 + 测试 | CI |
| `npm run verify` | typecheck + 单测 + 导入器测试 + build | **push 前自动跑**（pre-push hook） |

### pre-push hook

仓库里有 `.githooks/pre-push`，一次性启用：

```bash
npm run hooks:install     # = git config core.hooksPath .githooks
```

之后每次 `git push`（只推 tag 除外）都会跑 `npm run verify`，不通过就拦下。

| 场景 | 做法 |
|---|---|
| 急事要推 | `git push --no-verify` |
| 临时关掉 | `SKIP_VERIFY=1 git push` |
| 看失败原因 | `/tmp/leuven-verify.log` |

为什么用 `.githooks` 而不是 husky：不引依赖，脚本就是 20 行 bash，
谁 clone 下来跑一次 `npm run hooks:install` 就行。

## 7.12 中英文（i18n）

实现：`src/i18n/`，**用中文原文当 key**，英文查表。

```ts
// en.ts
export const EN = { '报名': 'Register', '名额已满': 'Fully booked' }

// 组件里
import { tr } from '../i18n'
<span>{tr('报名')}</span>
```

为什么不用 i18next：没有插值复数等复杂需求，字典就是一个对象；漏翻自动退回中文，
不会出现 `errors.unknown`。

- 语言存在 localStorage，`?lang=en` 可覆盖，浏览器非中文默认英文
- 纯函数/Canvas 里用 `tr()`；需要随切换重渲染的地方用 `useI18n()`
- 海报的日期格式、`Organiser`、`Scan to register` 都走同一套

**补翻译**：在 `en.ts` 加一行，然后把页面里的 `>中文<` 换成 `>{tr('中文')}<`。

**检查漏翻**：

- `node scripts/check-en-all.mjs`：逐页扫描 placeholder / option / hint / chip / button
- `node scripts/check-left-text.mjs`：逐页列出正文里的中文行（抓说明段、空状态）
- `node scripts/check-admin-en.mjs`：组织者视角（座位/记账/后台）专项扫描

三个脚本都需要本地 `npm run preview` 在 4173。

### 静态检查（CI 必过）

`npm run check:i18n`：用 **TypeScript 编译器解析 JSX**，不需要浏览器，能进 CI 与 pre-push。

抓三类位置：

1. **JSX 文本节点**（跨行也算）—— `<p>中文</p>`
2. **显示类属性** —— `placeholder="中文"`
3. **JSX 表达式里的字符串** —— `{busy ? '抓取中…' : '识别'}`

已被 `tr()` / `t()` / `tv()` / `translate()` 包裹的不算问题；业务数据在 `.ts` 里不会被误报。

**为什么不用正则**：正则按行匹配，跨行文本和三元里的字符串都会漏——早期版本正是这么漏掉「智能导入」整段说明的。

**带变量的文案用 `tv()`**：

```tsx
{tv('{n} 人待处理', { n: pending.length })}
```

对应词条：`"{n} 人待处理": "{n} to review"`。不要把一句话拆成几个 `{tr()}` 片段——
中文语序和英文不一样，拼出来会读不通。

例外写进 `scripts/i18n-allowlist.txt`（格式 `文件后缀|文字片段`）。

**注意**：无头浏览器默认语言是 en-US，应用会自动进英文，所以按中文标签点按钮的
e2e 脚本必须显式带 `?lang=zh`（已在脚本里处理）。

**活动名与地点**：`settings.eventNameEn` / `settings.venueEn` 是可选字段，
英文模式优先用它们，避免把组织方名称也翻译错。

**每场活动也有英文**：`EventItem.titleEn / venueEn / summaryEn`。

**报名跳转**：活动卡的「报名 / 详情」会带上 `?event=<slug>&tab=register`，
控制台切到那场活动再打开报名页。App 启动时读 `?tab=`，切标签也会写回地址栏，
所以刷新和分享都会停在同一个页面。

**settings 的扩展字段**：`eventNameEn` / `venueEn` 这类列上没有的字段，
服务端存进 `event_extras.data.settings`，读取时合并回来。列上的字段优先。

**活动列表与「当前活动」解耦**：Events 页展示的是
「当前快照的 events + `GET /api/events` 的全局列表」合并结果，
所以切到任何一场活动都能看到全部活动，点卡片照旧深链到那场的报名页。

**切换器的英文名**：`/api/events` 返回 `nameEn`（来自 `event_extras.settings`），
客户端还有 `src/domain/knownEvents.ts` 的兜底表。新活动要么在后台填
「活动名称（English）」，要么在兜底表加一行，否则英文界面会退回中文。

**孤儿数据**：删活动只删 `events` 行，`event_extras` 会留孤行。
清理语句：

```sql
delete from event_extras where event_slug not in (select slug from events);
```

**报名自动进名录**：`/api/register` 成功后会把这个人 upsert 进 `people`
（按 wechat / email 去重，`source: 'registration'`）。
下次在**任何一场**活动的报名页搜索就能带出资料，改完再提交。

**活动切换**：头部有活动下拉，任意两场之间可以互跳（`?event=slug`）。
列表来自 `GET /api/events`（整张 events 表），**不是**当前快照里的 `events` 数组——
否则切到一场 events 为空的活动后，就再也切不回去了。
横幅只在「控制台 ≠ 最近一场」时出现；比较用 slug，不用标题
（标题可能来自 events 数组，和 settings 里的不一致）。

**演示口令的暴露**：活动页「你想以什么身份参与」的管理者卡片下面直接写了口令，
点一下可复制。这是有意为之——让校友先体验组织者视角，比讲十遍「欢迎来做志愿者」有用。

**顶部展示哪一场**：取 `events` 里 `status=upcoming` 且未过期、日期最近的那场
（标题/地点/日期/倒计时都跟着它）。没有就回退到 `settings`。
控制台的数据仍绑定 `settings` 对应的活动，所以组织者会额外看到
「Console: <正在管理的活动>」小标——两者不一致时提醒一下。

**回顾可以有多本相册**：`EventRecap.links[]`（url + code）。
写了 links 就逐行渲染，没写则退回单数 `netdiskUrl`。活动卡片、详情弹窗、
发起活动区都按当前语言取值（`eventText()`），留空自动退回中文。

### 语言不能造成数据分裂

**存储永远是中文常量**，英文只存在于展示层：

```
输入：Solution Collab（英文界面点选）
  ↓ canonicalTag()
存储：技术合作
  ↓ tr()
展示：Solution Collab
```

- `domain/canonical.ts`：`canonicalTag()` 把中文或英文收敛到同一个值
- 入口全过一遍：`validateRegistration`（报名/编辑资料）、`migrateSnapshot`（老数据自愈）
- 匹配算法比较的是**存储值**，所以中英用户天然互通

不这么做的话，一个人填「技术合作」、另一个人填「Solution Collab」，
匹配和筛选中就会变成两个不同的标签——这正是要避免的隔阂。

### 服务端也要收敛

客户端会正规化，但 **API 是公开的**：有人直接 `curl` 传英文，数据里就会多一份。

- `server/canonical.mjs`：读 `server/canonical-map.json`（英文 → 中文）
- `/api/register` 与 `/api/patch` 的 participant 写入前都过一遍
- 改完译法必须重新生成映射：`npm run gen:canonical`
- 映射只收「值词表」（行业/需求/标签/阶段/分类），界面文案不进映射，
  否则自由文本里的 "overview" 会被改写成「概览」

枚举值不合法时返回 **400**（`22P02` → 400），不再 500。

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

- 业务问题：管理者
- 部署与数据：IT
- 代码：见 Git 提交记录
