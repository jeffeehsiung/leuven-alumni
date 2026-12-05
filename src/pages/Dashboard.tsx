import { useMemo } from 'react'
import { useApp } from '../store'
import { Card, Progress, SectionHead, Stat } from '../ui'

export default function Dashboard({ go }: { go: (id: string) => void }) {
  const { participants, needs, suggestions, settings, demo } = useApp()

  const checked = participants.filter((p) => p.checkedInAt).length
  const kids = participants.reduce((acc, p) => acc + p.kids, 0)
  const industries = useMemo(() => {
    const map: Record<string, number> = {}
    participants.forEach((p) => {
      map[p.industry] = (map[p.industry] ?? 0) + 1
    })
    return Object.entries(map).sort((a, b) => b[1] - a[1])
  }, [participants])
  const maxIndustry = industries.length ? industries[0][1] : 1

  const tagged = participants.filter((p) => p.industry && p.keywords.length > 0).length
  const withContact = participants.filter((p) => p.consent.publishContact && p.contact).length
  const contributing = participants.filter((p) => (p.contrib?.types?.length ?? 0) > 0).length
  const pendingSuggestions = suggestions.filter((s) => !s.reply).length

  const health = [
    {
      ok: tagged === participants.length && participants.length > 0,
      title: '名帖标签完整度',
      detail: `${tagged} / ${participants.length} 位校友填了行业 + 关键词`,
      hint: '标签是现场破冰和换桌分组的燃料，报名表里设为必填最有效。',
      action: '去报名表',
      tab: 'register',
    },
    {
      ok: needs.length > 0,
      title: '需求墙已开张',
      detail: `${needs.length} 条需求，累计 ${needs.reduce((a, n) => a + n.helpers.length, 0)} 次「我能帮」`,
      hint: '哪怕只有 5 条，现场就有一个自然的搭话理由。',
      action: '去看看',
      tab: 'needs',
    },
    {
      ok: contributing > 0,
      title: '贡献意愿有人填',
      detail: `${contributing} 人写明了「促成合作愿意贡献什么」`,
      hint: '有这一栏，谈合作就不用从「你能给我什么」开始，从「我能给什么」开始。',
      action: '看名帖墙',
      tab: 'wall',
    },
    {
      ok: pendingSuggestions === 0 && suggestions.length > 0,
      title: '建议都有回复',
      detail: `${suggestions.length} 条建议，${pendingSuggestions} 条待回复`,
      hint: '回复比采纳更重要 —— 不回复的建议，明年就变成不来的人。',
      action: '去建议区',
      tab: 'feedback',
    },
    {
      ok: kids > 0,
      title: '儿童区有人数底数',
      detail: `已登记 ${kids} 位小朋友`,
      hint: '按 1 位志愿者看 5–6 个孩子的比例排班，现场就不会失控。',
      action: '看名单',
      tab: 'wall',
    },
    {
      ok: participants.length > 0 && checked > 0,
      title: '签到流程',
      detail: `${checked} 人已签到`,
      hint: '签到即触发「欢迎 + 你的桌号 + 需求墙位置」的消息，转化率最高。',
      action: '去签到',
      tab: 'checkin',
    },
  ]

  return (
    <div className="stack">
      <section className="hero">
        <div>
          <div className="hero-kicker">校友会活动操作台</div>
          <h1 className="hero-title">{settings.eventName}</h1>
          <p className="hero-meta">
            {settings.eventDate} · {settings.venue} · {settings.tables} 桌 × {settings.seatsPerTable} 人 ·{' '}
            {settings.rounds} 轮换桌
          </p>
          <div className="btn-row">
            <button className="btn btn-primary" onClick={() => go('register')}>
              录入一位校友
            </button>
            <button className="btn btn-ghost" onClick={() => go('seating')}>
              生成换桌方案
            </button>
          </div>
        </div>
        <div className="hero-side">
          <div className="hero-num">{participants.length}</div>
          <div className="hero-num-label">已报名</div>
          <Progress value={checked} max={Math.max(participants.length, 1)} />
          <div className="hero-foot">
            已签到 {checked} 人 · 儿童 {kids} 位
          </div>
        </div>
      </section>

      {demo ? (
        <div className="notice">
          当前是<strong>演示数据</strong>（12 位虚构校友）。正式启用前，请到「后台 → 清空演示数据」。
        </div>
      ) : null}

      <div className="grid grid-4">
        <Stat label="报名人数" value={participants.length} hint="含家属登记" />
        <Stat label="行业覆盖" value={industries.length} hint="换桌分组的多样性基数" />
        <Stat label="需求条目" value={needs.length} hint="现场对接的抓手" />
        <Stat label="愿贡献资源" value={contributing} hint="促成合作时愿意给什么" />
        <Stat label="公开联系方式" value={withContact} hint="仅在本人授权后展示" />
        <Stat label="随行儿童" value={kids} hint="决定儿童区人手" />
        <Stat label="建议反馈" value={suggestions.length} hint={pendingSuggestions + ' 条待回复'} />
        <Stat
          label="签到率"
          value={participants.length ? Math.round((checked / participants.length) * 100) + '%' : '—'}
          hint="现场实时"
        />
      </div>

      <div className="grid grid-2">
        <Card className="pad">
          <SectionHead title="行业分布" desc="看这张图就知道圆桌论坛该请谁" />
          {industries.length === 0 ? (
            <div className="empty">还没有报名数据</div>
          ) : (
            <div className="bar-list">
              {industries.map(([name, n]) => (
                <div className="bar-row" key={name}>
                  <span className="bar-label">{name}</span>
                  <span className="bar-track">
                    <span className="bar-fill" style={{ width: Math.round((n / maxIndustry) * 100) + '%' }} />
                  </span>
                  <span className="bar-val">{n}</span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="pad">
          <SectionHead title="筹备健康度" desc="这六项是「参与感」的先行指标" />
          <div className="list">
            {health.map((h) => (
              <div className="list-row" key={h.title}>
                <span className={'dot ' + (h.ok ? 'dot-ok' : 'dot-warn')} />
                <div className="row-main">
                  <div className="row-title">{h.title}</div>
                  <div className="row-sub">{h.detail}</div>
                  <div className="row-hint">{h.hint}</div>
                </div>
                <button className="btn btn-sm btn-ghost" onClick={() => go(h.tab)}>
                  {h.action}
                </button>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  )
}
