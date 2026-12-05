-- 最小种子：一届活动 + 两条示例数据（生产环境请勿执行）
insert into events (slug, name, starts_at, venue, tables, seats_per_table, rounds)
values ('2027-shanghai', '鲁汶大学上海校友会 · 年度聚会', '2027-06-12 13:30+08', '上海 · 虹口', 6, 4, 3)
on conflict (slug) do nothing;

insert into participants (
  event_id, code, name, cohort, program, company, city, industry,
  keywords, need_types, need_text, contrib_types, contrib_form, contrib_note
)
select e.id, 'L-001', '陈思远', 2012, '材料科学与工程', '中芯国际', '上海', '半导体/集成电路',
       array['光刻胶','薄膜工艺'], array['找技术伙伴']::need_type_t[],
       '在找做先进封装材料的高校课题组', array['技术咨询']::contrib_type_t[],
       '无偿帮忙', '可以对接验证线'
from events e where e.slug = '2027-shanghai'
on conflict (event_id, code) do nothing;

insert into suggestions (event_id, category, body, author_name, anonymous)
select e.id, '现场形式', '减少轮番上台讲话，改成每人 3 分钟的闪电分享。', '张靖 08 材料', false
from events e where e.slug = '2027-shanghai';
