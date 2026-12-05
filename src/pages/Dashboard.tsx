import { useMemo, useState } from 'react'
import { tr, useI18n } from '../i18n'
import { computeStats, industryDistribution } from '../app/selectors'
import { useApp } from '../app/store'
import { Card, Progress, SectionHead, Stat } from '../ui'
import ClaimProfile from '../components/ClaimProfile'
import { isOrganizer } from '../domain/config'
import { useRole } from '../app/roles'

export default function Dashboard({ go }: { go: (id: string) => void }) {
  const { tv } = useI18n()
  const { lang } = useI18n()
  const snapshot = useApp()
  const { settings, demo } = snapshot
  // 支持分享 ?claim=1 直接打开认领弹窗
  const role = useRole()
  const isOrganizer_ = isOrganizer(role)
  const [claimOpen, setClaimOpen] = useState(
    () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('claim') === '1',
  )
  const unclaimed = snapshot.people.filter((person) => !person.claimedAt).length

  // 派生数据统一走 selectors：页面只负责渲染，不负责计算
  const stats = useMemo(() => computeStats(snapshot), [snapshot])
  const industries = useMemo(() => industryDistribution(snapshot.participants), [snapshot.participants])
  const busiestIndustry = industries[0]?.count ?? 1

  const health = [
    {
      ok: stats.pendingCount === 0,
      title: '待确认报名',
      detail: `${stats.pendingCount} ${tr('人等待确认（确认后才进入名帖墙与匹配）')}`,
      hint: '报名即被确认会让名帖墙混入无效信息；确认动作本身也是筛选。',
      action: '去后台',
      tab: 'admin',
    },
    {
      ok: stats.taggedCount === stats.registered && stats.registered > 0,
      title: '名帖标签完整度',
      detail: `${stats.taggedCount} / ${stats.registered} ${tr('位校友填了行业 + 关键词')}`,
      hint: '标签是现场破冰和换桌分组的燃料，报名表里设为必填最有效。',
      action: '去报名表',
      tab: 'register',
    },
    {
      ok: stats.needCount > 0,
      title: '需求墙已开张',
      detail: `${stats.needCount} ${tr('条需求，累计')} ${stats.helperCount} ${tr('次「我能帮」')}`,
      hint: '哪怕只有 5 条，现场就有一个自然的搭话理由。',
      action: '去看看',
      tab: 'needs',
    },
    {
      ok: stats.contributingCount > 0,
      title: '贡献意愿有人填',
      detail: `${stats.contributingCount} ${tr('人写明了「促成合作愿意贡献什么」')}`,
      hint: '有这一栏，谈合作就不用从「你能给我什么」开始，从「我能给什么」开始。',
      action: '看名帖墙',
      tab: 'wall',
    },
    {
      ok: stats.pendingReplyCount === 0 && stats.suggestionCount > 0,
      title: '建议都有回复',
      detail: `${stats.suggestionCount} ${tr('条建议，')} ${stats.pendingReplyCount} ${tr('条待回复')}`,
      hint: '回复比采纳更重要 —— 不回复的建议，明年就变成不来的人。',
      action: '去建议区',
      tab: 'feedback',
    },
    {
      ok: stats.kids > 0,
      title: '儿童区有人数底数',
      detail: `${tr('已登记')} ${stats.kids} ${tr('位小朋友')}`,
      hint: '按 1 位志愿者看 5–6 个孩子的比例排班，现场就不会失控。',
      action: '看名单',
      tab: 'wall',
    },
    {
      ok: stats.checkedIn > 0,
      title: '签到流程',
      detail: `${stats.checkedIn} ${tr('人已签到')}`,
      hint: '签到即触发「欢迎 + 你的桌号 + 需求墙位置」的消息，转化率最高。',
      action: '去签到',
      tab: 'checkin',
    },
  ]

  return (
    <div className="stack">
      {snapshot.people.length > 0 && unclaimed > 0 ? (
        <div className="claim-banner">
          <span>
            {tv('校友名录里已经导入了 {n} 位校友，其中 {m} 位还没认领。 如果你在名单里，花 30 秒认领一下，以后报名不用重填。', {
              n: snapshot.people.length,
              m: unclaimed,
            })}
          </span>
          <button className="btn btn-primary btn-sm" data-testid="claim-open" onClick={() => setClaimOpen(true)}>{tr("认领我的资料")}</button>
        </div>
      ) : null}

      <ClaimProfile open={claimOpen} onClose={() => setClaimOpen(false)} />

      <section className="hero">
        <div>
          <div className="hero-kicker">{tr("校友会活动操作台")}</div>
          <h1 className="hero-title">{lang === 'en' && settings.eventNameEn ? settings.eventNameEn : settings.eventName}</h1>
          <p className="hero-meta">
            {settings.eventDate} ·{' '}
            {lang === 'en' && settings.venueEn ? settings.venueEn : settings.venue} · {settings.tables} {tr('桌')} × {settings.seatsPerTable} {tr('人')} ·{' '}
            {settings.rounds} {tr('轮换桌')}
          </p>
          <div className="btn-row">
            <button className="btn btn-primary" onClick={() => go('register')}>{tr("录入一位校友")}</button>
            <button className="btn btn-ghost" onClick={() => go('seating')}>{tr("生成换桌方案")}</button>
          </div>
        </div>
        <div className="hero-side">
          {isOrganizer_ ? (
            <>
              <div className="hero-num">{stats.registered}</div>
              <div className="hero-num-label">{tr("已报名")}</div>
              <Progress value={stats.checkedIn} max={Math.max(stats.registered, 1)} />
              <div className="hero-foot">
                {tv('已签到 {a} 人 · 儿童 {b} 位', { a: stats.checkedIn, b: stats.kids })}
              </div>
            </>
          ) : (
            <>
              <div className="hero-num">{tr("开放")}</div>
              <div className="hero-num-label">{tr("报名中")}</div>
              <div className="hero-foot">{tr("名额有限，报满即止")}</div>
            </>
          )}
        </div>
      </section>

      {demo ? (
        <div className="notice">
          {lang === 'en' ? (
            <>
              You are viewing <strong>{tr('演示数据')}</strong> ({stats.registered} fictional alumni).
              Clear it in <strong>Admin</strong> before going live.
            </>
          ) : (
            <>
              {tv('当前是{d}位虚构校友）。正式启用前，请到「后台 → 清空演示数据」。', { d: stats.registered })}
            </>
          )}
        </div>
      ) : null}

      <div className="grid grid-4">
        {isOrganizer_ ? (
          <Stat label={tr("报名人数")} value={stats.registered} hint={stats.pendingCount > 0 ? `${stats.pendingCount} ${tr('人待确认')}` : tr('全部已确认')} />
        ) : null}
        <Stat label={tr("行业覆盖")} value={stats.industryCount} hint={tr("换桌分组的多样性基数")} />
        <Stat label={tr("需求条目")} value={stats.needCount} hint={tr("现场对接的抓手")} />
        <Stat label={tr("愿贡献资源")} value={stats.contributingCount} hint={tr("促成合作时愿意给什么")} />
        <Stat label={tr("公开联系方式")} value={stats.contactableCount} hint={tr("仅在本人授权后展示")} />
        <Stat label={tr("随行儿童")} value={stats.kids} hint={tr("决定儿童区人手")} />
        <Stat label={tr("建议反馈")} value={stats.suggestionCount} hint={`${stats.pendingReplyCount} ${tr('条待回复')}`} />
        <Stat label={tr("签到率")} value={stats.registered ? stats.checkInRate + '%' : '—'} hint={tr("现场实时")} />
      </div>

      <div className="grid grid-2">
        <Card className="pad">
          <SectionHead title={tr("行业分布")} desc={tr("看这张图就知道圆桌论坛该请谁")} />
          {industries.length === 0 ? (
            <div className="empty">{tr("还没有报名数据")}</div>
          ) : (
            <div className="bar-list">
              {industries.map((bucket) => (
                <div className="bar-row" key={bucket.industry}>
                  <span className="bar-label">{tr(bucket.industry)}</span>
                  <span className="bar-track">
                    <span
                      className="bar-fill"
                      style={{ width: Math.round((bucket.count / busiestIndustry) * 100) + '%' }}
                    />
                  </span>
                  <span className="bar-val">{bucket.count}</span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="pad">
          <SectionHead title={tr("筹备健康度")} desc={tr("这些是「参与感」与「组织健康度」的先行指标")} />
          <div className="list">
            {health.map((item) => (
              <div className="list-row" key={item.title}>
                <span className={'dot ' + (item.ok ? 'dot-ok' : 'dot-warn')} />
                <div className="row-main">
                  <div className="row-title">{tr(item.title)}</div>
                  <div className="row-sub">{tr(item.detail)}</div>
                  <div className="row-hint">{tr(item.hint)}</div>
                </div>
                <button className="btn btn-sm btn-ghost" onClick={() => go(item.tab)}>
                  {tr(item.action)}
                </button>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  )
}
