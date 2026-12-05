import { useMemo, useState } from 'react'
import { tr } from '../i18n'
import { useApp } from '../app/store'
import { confirmedParticipants } from '../app/selectors'
import { INDUSTRIES, NEED_COLOR } from '../domain/config'
import type { Participant } from '../domain/models'
import { Card, Empty, Modal, SectionHead } from '../ui'

const STAR_KEY = 'leuven-alumni-starred'

function loadStars(): string[] {
  try {
    return JSON.parse(localStorage.getItem(STAR_KEY) ?? '[]') as string[]
  } catch {
    return []
  }
}

export default function Wall() {
  const { participants: all } = useApp()
  const participants = confirmedParticipants(all)
  const [q, setQ] = useState('')
  const [industry, setIndustry] = useState('全部')
  const [need, setNeed] = useState('全部')
  const [starredOnly, setStarredOnly] = useState(false)
  const [stars, setStars] = useState<string[]>(loadStars)
  const [active, setActive] = useState<Participant | null>(null)
  const [copied, setCopied] = useState(false)

  const toggleStar = (id: string) => {
    const next = stars.includes(id) ? stars.filter((x) => x !== id) : [...stars, id]
    setStars(next)
    localStorage.setItem(STAR_KEY, JSON.stringify(next))
  }

  const list = useMemo(() => {
    const kw = q.trim().toLowerCase()
    return participants
      .filter((p) => (industry === '全部' ? true : p.industry === industry))
      .filter((p) => (need === '全部' ? true : p.needTypes.includes(need as Participant['needTypes'][number])))
      .filter((p) => (starredOnly ? stars.includes(p.id) : true))
      .filter((p) =>
        kw === ''
          ? true
          : [p.name, p.company, p.program, p.industry, p.keywords.join(' '), p.needText]
              .join(' ')
              .toLowerCase()
              .includes(kw),
      )
  }, [participants, q, industry, need, starredOnly, stars])

  const copyContact = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      window.prompt('手动复制：', text)
    }
  }

  return (
    <div className="stack">
      <Card className="pad">
        <SectionHead
          title={tr("名帖墙")}
          desc={tr("按行业和需求筛选，比「随缘寒暄」高一个数量级的命中率。")}
          action={<span className="muted">{list.length} / {participants.length} {tr("人")}</span>}
        />

        <div className="filter-bar">
          <input className="input" placeholder={tr("搜姓名 / 公司 / 关键词")} value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="input" value={industry} onChange={(e) => setIndustry(e.target.value)}>
            <option value="全部">{tr("全部行业")}</option>
            {INDUSTRIES.map((i) => (
              <option key={i} value={i}>{tr(i)}</option>
            ))}
          </select>
          <select className="input" value={need} onChange={(e) => setNeed(e.target.value)}>
            <option value="全部">{tr("全部需求")}</option>
            {Object.keys(NEED_COLOR).map((n) => (
              <option key={n} value={n}>{tr(n)}</option>
            ))}
          </select>
          <button className={'btn btn-sm ' + (starredOnly ? 'btn-primary' : 'btn-ghost')} onClick={() => setStarredOnly((v) => !v)}>
            ★ {tr('我的收藏')} {stars.length}
          </button>
        </div>

        {list.length === 0 ? (
          <Empty text={tr("没有匹配的校友，试试放宽筛选条件。")} />
        ) : (
          <div className="wall-grid">
            {list.map((p) => (
              <button className="person-card" key={p.id} onClick={() => setActive(p)}>
                <div className="person-top">
                  <span className="avatar">{p.name.slice(0, 1)}</span>
                  <div>
                    <div className="person-name">
                      {p.name}
                      {p.checkedInAt ? <span className="badge-ok">{tr("已签到")}</span> : null}
                    </div>
                    <div className="person-meta">
                      {tr('Class of')} {p.cohort} · {tr(p.program) || '—'}
                    </div>
                  </div>
                </div>
                <div className="person-meta">{p.consent.publishCompany ? p.company || '—' : tr('公司未公开')}</div>
                <div className="tag-row">
                  {p.consent.publishIndustry ? <span className="tag tag-blue">{tr(p.industry)}</span> : null}
                  {p.keywords.slice(0, 3).map((k) => (
                    <span className="tag tag-gray" key={k}>
                      {k}
                    </span>
                  ))}
                </div>
                {p.needTypes.length > 0 ? (
                  <div className="tag-row">
                    {p.needTypes.map((n) => (
                      <span className={'tag tag-' + (NEED_COLOR[n] ?? 'gray')} key={n}>
                        {tr(n)}
                      </span>
                    ))}
                  </div>
                ) : null}
                {(p.contrib?.types?.length ?? 0) > 0 ? (
                  <div className="contrib-line">
                    {tr('愿贡献：')}
                    {p.contrib.types.slice(0, 2).map((type) => tr(type)).join(' / ')}
                  </div>
                ) : null}
              </button>
            ))}
          </div>
        )}
      </Card>

      <Modal open={active !== null} onClose={() => setActive(null)} title={tr("校友名片")}>
        {active ? (
          <div className="stack">
            <div className="person-top">
              <span className="avatar avatar-lg">{active.name.slice(0, 1)}</span>
              <div>
                <div className="person-name big">{active.name}</div>
                <div className="person-meta">
                  {tr('Class of')} {active.cohort} · {tr(active.program) || '—'} · {tr(active.city)}
                </div>
              </div>
            </div>
            <div className="kv">
              <span>{tr("编号")}</span>
              <b>{active.code}</b>
            </div>
            <div className="kv">
              <span>{tr("公司")}</span>
              <b>{active.consent.publishCompany ? active.company || '—' : tr('未公开')}</b>
            </div>
            <div className="kv">
              <span>{tr("行业")}</span>
              <b>{tr(active.industry)}</b>
            </div>
            <div className="kv">
              <span>{tr("关键词")}</span>
              <b>{active.keywords.join(' / ') || '—'}</b>
            </div>
            <div className="kv">
              <span>{tr("需求")}</span>
              <b>{active.needText || tr('未填写')}</b>
            </div>
            <div className="kv">
              <span>{tr("愿贡献")}</span>
              <b>
                {active.contrib?.types?.length
                  ? active.contrib.types.join(' / ') +
                    (active.contrib.form ? ' · ' + active.contrib.form : '')
                  : tr('未填写')}
              </b>
            </div>
            {active.contrib?.note ? (
              <div className="kv">
                <span>{tr("贡献说明")}</span>
                <b>{active.contrib.note}</b>
              </div>
            ) : null}
            <div className="kv">
              <span>{tr("联系方式")}</span>
              <b>{active.consent.publishContact ? active.contact || '—' : tr('未授权公开')}</b>
            </div>
            <div className="btn-row">
              <button className="btn btn-primary" onClick={() => toggleStar(active.id)}>
                {stars.includes(active.id) ? `★ ${tr('取消收藏')}` : `☆ ${tr('收藏这个人')}`}
              </button>
              {active.consent.publishContact && active.contact ? (
                <button className="btn btn-ghost" onClick={() => copyContact(active.contact)}>
                  {copied ? tr('已复制') : tr('复制联系方式')}
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
