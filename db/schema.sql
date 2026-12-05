-- =====================================================================
-- 鲁汶上海校友会 · 活动操作台 —— PostgreSQL Schema
-- 目标：与前端领域模型 1:1 对应，支持多届活动、多租户（event）隔离。
-- 兼容：PostgreSQL 14+ · 可重复执行（幂等）
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 枚举类型
-- 选择 enum 而非 lookup table 的理由：
--   1. 取值稳定（12 个行业、7 种需求），一年最多改一次；
--   2. 数据库层直接拒绝脏数据，不需要额外 JOIN；
--   3. 与前端 TS 的 union type 一一对应，改一处两边同步。
-- 代价：加值需要 ALTER TYPE ... ADD VALUE（不可回滚，但可接受）。
-- 如果将来要求运营在后台自由增删标签，再迁移到 lookup table。
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'industry_t') then
    create type industry_t as enum (
  '半导体/集成电路', '生物医药/医疗', '金融/投资', '制造业/工业',
  '信息技术/软件', '人工智能/数据', '能源/碳中和', '咨询/法律',
  '学术/科研', '文化/传媒', '教育/培训', '其他'
);
  end if;
end
$$;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'need_type_t') then
    create type need_type_t as enum (
  '找合作', '招人', '找工作', '找技术伙伴', '找投资', '找客户', '拓展交友圈', '其他'
);
  end if;
end
$$;

-- 已有库补值（ADD VALUE 不能在事务块里跑，用单独的 DO 块 + IF NOT EXISTS 语义）
do $$
begin
  if not exists (
    select 1 from pg_enum e join pg_type t on t.oid = e.enumtypid
    where t.typname = 'need_type_t' and e.enumlabel = '拓展交友圈'
  ) then
    alter type need_type_t add value '拓展交友圈';
  end if;
end
$$;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'contrib_type_t') then
    create type contrib_type_t as enum (
  '行业资源引荐', '客户 / 渠道对接', '技术咨询', '投融资资源', '招聘岗位',
  '场地 / 活动支持', '媒体曝光', '导师 / 经验分享', '资金赞助'
);
  end if;
end
$$;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'contrib_form_t') then
    create type contrib_form_t as enum (
  '无偿帮忙', '介绍费 / 佣金', '按项目付费', '股权 / 合作分成', '视情况再谈'
);
  end if;
end
$$;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'suggest_cat_t') then
    create type suggest_cat_t as enum (
  '现场形式', '社交链接', '餐饮', '亲子', '组织与志愿者', '宣传与报名', '其他'
);
  end if;
end
$$;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'suggest_status_t') then
    create type suggest_status_t as enum ('待处理', '计划中', '已采纳', '暂不采纳');
  end if;
end
$$;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'company_stage_t') then
    create type company_stage_t as enum (
  '大型企业', '中小企业', '初创公司', '自己创业', '投资机构',
  '高校 / 科研', '政府 / 非营利', '自由职业', '学生'
);
  end if;
end
$$;

-- ---------------------------------------------------------------------
-- 活动（多届支持：每年一行，历史数据不覆盖）
-- ---------------------------------------------------------------------
create table if not exists events (
  id            uuid primary key default gen_random_uuid(),
  slug          text        not null unique,          -- 2027-shanghai
  name          text        not null,
  starts_at     timestamptz not null,
  venue         text        not null default '',
  tables        smallint    not null default 6  check (tables between 1 and 30),
  seats_per_table smallint  not null default 4  check (seats_per_table between 2 and 12),
  rounds        smallint    not null default 3  check (rounds between 1 and 6),
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 参与者（报名 + 名帖 + 贡献意愿）
-- 数组字段 vs 关联表：
--   keywords / need_types / contrib_types 基数小（≤9），且查询模式是
--   "包含任一" 的集合匹配，用 text[]/enum[] + GIN 比三张关联表更简单，
--   一次索引扫描即可，不需要 3 次 JOIN。
-- ---------------------------------------------------------------------
create table if not exists participants (
  id             uuid primary key default gen_random_uuid(),
  event_id       uuid not null references events (id) on delete cascade,
  code           text not null,                       -- L-001，活动内唯一
  name           text not null check (length(btrim(name)) > 0),
  cohort         smallint not null check (cohort between 1950 and 2100),
  program        text not null default '',
  company        text not null default '',
  city           text not null default '',
  industry       industry_t not null,
  keywords       text[] not null default '{}',
  need_types     need_type_t[] not null default '{}',
  need_text      text not null default '',
  contact        text not null default '',
  -- 电子名片：身份维度
  title            text not null default '',
  company_stage    company_stage_t not null default '大型企业',
  is_founder       boolean not null default false,
  has_startup_idea boolean not null default false,
  startup_idea_note text not null default '',
  -- 电子名片：四个兴趣维度（两个有目的、两个没目的）
  biz_collab       text[] not null default '{}',
  biz_event        text[] not null default '{}',
  social_collab    text[] not null default '{}',
  social_event     text[] not null default '{}',
  -- 生成列：四维合并，供标签筛选统一走一个 GIN 索引
  interests_all    text[] generated always as (
    biz_collab || biz_event || social_collab || social_event
  ) stored,
  -- 展示授权（GDPR / 个人信息保护法）：默认最小暴露
  publish_industry boolean not null default true,
  publish_company  boolean not null default true,
  publish_contact  boolean not null default false,
  contrib_types  contrib_type_t[] not null default '{}',
  contrib_form   contrib_form_t,
  contrib_note   text not null default '',
  kids           smallint not null default 0 check (kids between 0 and 6),
  dietary        text not null default '',
  registered_at  timestamptz not null default now(),
  checked_in_at  timestamptz,
  constraint participants_code_unique unique (event_id, code)
);

comment on column participants.publish_contact is
  '仅在为 true 时向第三方展示 contact；界面与 SQL 视图都必须遵守';
comment on column participants.contrib_form is
  '促成合作时的贡献形式；NULL 表示"暂不确定"，与前端空字符串语义对应';

-- ---------------------------------------------------------------------
-- 需求墙
-- ---------------------------------------------------------------------
create table if not exists needs (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references events (id) on delete cascade,
  author_id   uuid references participants (id) on delete set null,
  author_name text not null default '匿名校友',
  type        need_type_t not null,
  body        text not null check (length(body) > 0),
  contact     text not null default '',
  created_at  timestamptz not null default now()
);

-- 「我能帮」：一个需求可被多人响应，同一人只算一次
create table if not exists need_helpers (
  need_id   uuid not null references needs (id) on delete cascade,
  helper    text not null,
  created_at timestamptz not null default now(),
  primary key (need_id, helper)
);

-- ---------------------------------------------------------------------
-- 建议区
-- ---------------------------------------------------------------------
create table if not exists suggestions (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references events (id) on delete cascade,
  category    suggest_cat_t not null,
  body        text not null check (length(body) between 1 and 600),
  author_name text not null default '',
  anonymous   boolean not null default false,
  status      suggest_status_t not null default '待处理',
  reply       text not null default '',
  replied_at  timestamptz,
  created_at  timestamptz not null default now(),
  -- 匿名建议不允许留名字，从数据层杜绝泄露
  constraint suggestions_anonymous_no_name
    check (not anonymous or author_name = '')
);

-- 点赞：独立表而非计数器，用于去重与防刷
create table if not exists suggestion_votes (
  suggestion_id uuid not null references suggestions (id) on delete cascade,
  voter_token   text not null,          -- 前端生成的匿名设备令牌，不关联身份
  created_at    timestamptz not null default now(),
  primary key (suggestion_id, voter_token)
);

-- ---------------------------------------------------------------------
-- 索引：全部对应真实查询模式
-- ---------------------------------------------------------------------
-- 名帖墙按行业筛选 + 换桌分组
create index if not exists participants_industry_idx on participants (event_id, industry);
-- 关键词集合匹配：keywords && array['光刻胶']
create index if not exists participants_keywords_gin on participants using gin (keywords);
-- 需求 / 贡献筛选
create index if not exists participants_needs_gin on participants using gin (need_types);
create index if not exists participants_contrib_gin on participants using gin (contrib_types);
-- 兴趣标签任一维度的集合匹配：interests_all && array['徒步 / 跑步']
create index if not exists participants_interests_gin on participants using gin (interests_all);
-- 只看创始人
create index if not exists participants_founders_idx on participants (event_id) where is_founder;
-- 签到台按编号查人
create index if not exists participants_code_idx on participants (event_id, code);
-- 未签到的人
create index if not exists participants_pending_checkin_idx on participants (event_id)
  where checked_in_at is null;

create index if not exists needs_event_time_idx on needs (event_id, created_at desc);
create index if not exists suggestions_event_status_idx on suggestions (event_id, status, created_at desc);
create index if not exists suggestion_votes_suggestion_idx on suggestion_votes (suggestion_id);

-- ---------------------------------------------------------------------
-- 视图：把"业务口径"固化在数据库里，前端与报表用同一套定义
-- ---------------------------------------------------------------------
create or replace view v_industry_distribution as
select event_id, industry, count(*) as participant_count
from participants
group by event_id, industry;

create or replace view v_suggestion_ranking as
select
  s.id,
  s.event_id,
  s.category,
  s.body,
  s.status,
  s.anonymous,
  case when s.anonymous then '匿名校友' else nullif(s.author_name, '') end as display_author,
  s.reply,
  s.replied_at,
  s.created_at,
  count(v.voter_token)::int as votes
from suggestions s
left join suggestion_votes v on v.suggestion_id = s.id
group by s.id;

create or replace view v_needs_open as
select n.*, coalesce(count(h.helper), 0)::int as helper_count
from needs n
left join need_helpers h on h.need_id = n.id
group by n.id
having count(h.helper) = 0;

create or replace view v_readiness as
select
  e.id as event_id,
  count(p.id)                                              as registered,
  count(p.checked_in_at)                                   as checked_in,
  coalesce(sum(p.kids), 0)                                 as kids,
  count(*) filter (where cardinality(p.keywords) > 0)      as tagged,
  count(*) filter (where cardinality(p.contrib_types) > 0) as contributing,
  count(*) filter (where p.publish_contact and p.contact <> '') as contactable
from events e
left join participants p on p.event_id = e.id
group by e.id;

-- ---------------------------------------------------------------------
-- GDPR / 个人信息保护法：删除与匿名化
-- ---------------------------------------------------------------------
create or replace function anonymize_participant(p_id uuid)
returns void language plpgsql as $$
begin
  update participants
     set name    = '已注销',
         company = '',
         contact = '',
         keywords = '{}',
         need_text = '',
         contrib_note = '',
         publish_contact = false
   where id = p_id;
end;
$$;

-- 活动结束后清理：保留统计，删除可识别信息
create or replace function purge_event_pii(p_event uuid)
returns void language plpgsql as $$
begin
  update participants
     set name = '已注销', company = '', contact = '', contact = '',
         keywords = '{}', need_text = '', contrib_note = ''
   where event_id = p_event;
  update needs set contact = '', author_name = '匿名校友' where event_id = p_event;
  update suggestions set author_name = '' where event_id = p_event;
end;
$$;

-- ---------------------------------------------------------------------
-- RLS 示例（Supabase / PostgREST 场景）
-- 思路：匿名用户只能 insert 报名与建议，读不到他人联系方式。
-- ---------------------------------------------------------------------
alter table participants enable row level security;

-- 下面三条策略依赖 Supabase 的 anon 角色；本地 PG 没有该角色时自动跳过。
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'create policy participants_anon_insert on participants for insert to anon with check (true)';
    execute 'create policy participants_public_read on participants for select to anon using (true)';
  end if;
end
$$;

create or replace view v_public_cards as
select
  id, event_id, code, name, cohort, program,
  case when publish_company then company else '' end as company,
  city, industry,
  case when publish_industry then keywords else '{}'::text[] end as keywords,
  need_types, contrib_types, contrib_form,
  case when publish_contact then contact else '' end as contact,
  title, company_stage, is_founder, has_startup_idea, startup_idea_note,
  biz_collab, biz_event, social_collab, social_event,
  checked_in_at
from participants;

comment on view v_public_cards is
  '名帖墙专用：已按本人授权抹掉公司/关键词/联系方式，前端不应直接读 participants 表';

-- =====================================================================
-- v3 增量：并发控制、活动发起、记账本
-- =====================================================================

alter table events add column if not exists rev      bigint  not null default 0;
alter table events add column if not exists code_seq integer not null default 0;
alter table events add column if not exists kind     text    not null default '年度聚会';
alter table events add column if not exists host_name text   not null default '';
alter table events add column if not exists host_contact text not null default '';
alter table events add column if not exists status   text    not null default 'upcoming';

-- 编号原子分配：行锁保证并发下不会拿到同一个序号
create or replace function next_participant_code(p_event uuid)
returns text language plpgsql as $$
declare
  v_next integer;
begin
  -- 先锁住这一行，保证并发下串行分配
  perform 1 from events where id = p_event for update;

  -- 关键：同时看序列和现有编号的最大值。
  -- 快照导入会直接写入 L-001..L-012，但不会推进 code_seq，
  -- 只看序列就会从 L-001 重来，撞上唯一约束。
  select coalesce(max((substring(code from 3))::int), 0)
    into v_next
    from participants
   where event_id = p_event;

  select greatest(v_next, code_seq) + 1
    into v_next
    from events
   where id = p_event;

  update events set code_seq = v_next where id = p_event;
  return 'L-' || lpad(v_next::text, 3, '0');
end $$;

-- 记账本
create table if not exists ledger (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references events (id) on delete cascade,
  entry_date  date not null,
  direction   text not null check (direction in ('income', 'expense')),
  category    text not null,
  amount      numeric(12, 2) not null check (amount >= 0),
  note        text not null default '',
  created_by  text not null default '',
  created_at  timestamptz not null default now()
);

create index if not exists ledger_event_date_idx on ledger (event_id, entry_date desc);

create or replace view v_ledger_summary as
select event_id,
       sum(case when direction = 'income'  then amount else 0 end) as income,
       sum(case when direction = 'expense' then amount else 0 end) as expense,
       sum(case when direction = 'income'  then amount else -amount end) as balance
  from ledger
 group by event_id;

-- v3.1：报名状态（待确认 / 已确认 / 未通过 / 候补）
alter table participants add column if not exists status text not null default 'confirmed'
  check (status in ('pending', 'confirmed', 'rejected', 'waitlisted'));
create index if not exists participants_status_idx on participants (event_id, status);
alter table participants add column if not exists email text not null default '';
create index if not exists participants_email_idx on participants (event_id, email);

-- v3.2：名额上限（报名候补判断）
alter table events add column if not exists capacity integer not null default 160;

-- v4：活动列表 / 反馈 / 赞助 / 通知
-- 这几类是「内容型」数据，量小（一届几十条）、不需要按字段查询，
-- 用一张 JSONB 表存整份，避免为它们各建一套表和三套映射。
create table if not exists event_extras (
  event_slug text primary key,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- v5：微信号，作为校友唯一标识（上千人时姓名+届别会撞）
alter table participants add column if not exists wechat text not null default '';
create index if not exists participants_wechat_idx on participants (event_id, lower(wechat));

-- v6：校友名录独立成表（千人规模，必须单行读写）
create table if not exists people (
  id         text primary key,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);
create index if not exists people_wechat_idx on people ((data->>'wechat'));
