![ERD](erd.png)

# 数据库设计（PostgreSQL）

## 为什么是现在这份 schema

先看数据规模：**一届活动 100–300 人，年度写一次，读几千次。**
这是个典型「读多写少、单租户数据量极小」的场景。所以设计目标不是扛高并发，而是：

1. **查询能不能一条 SQL 出结果**（名帖筛选、行业分布、未签到名单）
2. **授权能不能在数据层强制**（联系方式不该靠前端自觉）
3. **能不能支持多届历史**（明年复盘要用）

## 关系图

上图由 `db/erd.html` 渲染生成（`node scripts/erd-shot.mjs`），改 schema 时同步改它，不要手画。


```
events 1───N participants
   │              │
   │              └──1:N needs (author_id)
   ├──N needs ────N need_helpers
   └──N suggestions ──N suggestion_votes
```

## 关键取舍

| 决策 | 选择 | 理由 | 代价 |
|---|---|---|---|
| 行业 / 需求 / 贡献类型 | 原生 `enum` | 类型安全、无 JOIN、与 TS 联合类型一一对应 | 加值要 `ALTER TYPE` |
| 关键词 | `text[]` + GIN | 自由文本无固定分类，集合匹配一次索引扫描 | 无法做标签词典 |
| 签到 | `participants.checked_in_at` 列 | 1:1 关系，不需要建表 | 无法记录多次签到 |
| 点赞 | 独立表 + 唯一主键 | 天然去重、可防刷、可审计 | 多一次 JOIN（已有索引） |
| 匿名建议 | `check` 约束强制 author_name = '' | 从数据层杜绝泄露，而不是靠应用层记得抹掉 | 匿名者无法后续认领 |
| 联系方visibility | `publish_*` 三列 + 视图抹除 | GDPR 最小暴露原则，导出/前端统一走视图 | 查询必须走 `v_public_cards` |

## 查询模式 → 索引用途

| 场景 | SQL 形态 | 命中索引 |
|---|---|---|
| 名帖墙按行业筛 | `where event_id = $1 and industry = $2` | `participants_industry_idx` |
| 按关键词找人 | `where keywords && array['光刻胶']` | `participants_keywords_gin` |
| 换桌分组 | 全量读 `event_id` | `participants_industry_idx`（覆盖排序） |
| 签到台查人 | `where event_id=$1 and code=$2` | `participants_code_idx` |
| 未签到名单 | `where checked_in_at is null` | 部分索引 |
| 建议排行榜 | `select * from v_suggestion_ranking order by votes desc` | `suggestion_votes_suggestion_idx` |
| 行业分布 | `select * from v_industry_distribution` | 全表聚合，规模下 <5ms |

## 从 localStorage 迁到 Postgres 的路径

前端已经用 `Repository` 端口隔离了存储（见 `src/data/repository.ts`）。
迁移分三步，不推翻现有代码：

1. **建库**：执行 `schema.sql` + `seed.sql`
2. **写适配器**：`PostgresRepository implements Repository`，把 `load()` / `save()` 换成 PostgREST 或自建 API 调用
3. **改注入点**：`src/app/store.ts` 里 `new AppStore(new PostgresRepository(...))`

> 注意一个真实的约束：当前 `Repository` 是同步接口，而网络请求是异步的。
> 真正切换时需要把 `load()` 改成 `Promise`，并让 `useApp` 增加 loading 状态。
> 这一步在 `docs/12-architecture.md` 的路线图里，不是现在硬塞进去。

## 需要注意的坑

- **enum 值里带中文和斜杠**没问题，但 `ALTER TYPE ... ADD VALUE` 在旧版本事务里不可回滚，先测。
- **`v_public_cards` 用了 `security_invoker`**，需要 PG15+；PG14 请改用普通视图 + 显式权限。
- **`purge_event_pii` 会把姓名改成「已注销」**，如果要做留存分析，先跑统计再 purge。
- 时间统一 `timestamptz`，前端展示时再按 Asia/Shanghai 转换。
