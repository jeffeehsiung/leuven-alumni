import { useMemo, useState } from 'react'
import { useApp } from '../app/store'
import { confirmedParticipants } from '../app/selectors'
import { getCardMeId, setCardMeId } from '../app/prefs'
import {
  COMPANY_STAGES,
  INDUSTRIES,
  INTEREST_DIMENSIONS,
  STARTUP_STAGES,
  type CompanyStage,
} from '../domain/config'
import type { Participant } from '../domain/models'
import { personaLabel, rankByMatch, type MatchResult } from '../domain/matching'
import { downloadVCard, toCardText } from '../data/vcard'
import { Card, Empty, Modal, SectionHead } from '../ui'

function CardFace({ person, large = false }: { person: Participant; large?: boolean }) {
  const isStartup = STARTUP_STAGES.includes(person.companyStage)
  return (
    <div className={'ecard' + (large ? ' ecard-lg' : '')}>
      <div className="ecard-head">
        <span className="ecard-brand">KUL · 校友名片</span>
        <span className="ecard-code">{person.code}</span>
      </div>

      <div className="ecard-name">{person.name}</div>
      <div className="ecard-role">
        {person.title || personaLabel(person)}
        {person.company ? <span className="ecard-org"> @ {person.company}</span> : null}
      </div>
      <div className="ecard-sub">
        {person.cohort} 届 · {person.program || '—'} · {person.city}
      </div>

      <div className="tag-row">
        <span className="tag tag-blue">{person.industry}</span>
        <span className="tag tag-gray">{person.companyStage}</span>
        {isStartup ? <span className="tag tag-violet">新创</span> : null}
        {person.isFounder ? <span className="tag tag-rose">创始人</span> : null}
        {person.hasStartupIdea ? <span className="tag tag-amber">有创业想法</span> : null}
      </div>

      {person.hasStartupIdea && person.startupIdeaNote ? (
        <div className="ecard-idea">💡 {person.startupIdeaNote}</div>
      ) : null}

      <div className="ecard-interests">
        {INTEREST_DIMENSIONS.map((dimension) => {
          const tags = person.interests[dimension.key]
          if (tags.length === 0) return null
          return (
            <div className="ecard-interest-row" key={dimension.key}>
              <span className="ecard-interest-label">{dimension.short}</span>
              <span className="ecard-interest-tags">
                {tags.map((tag) => (
                  <span className={'tag tag-' + dimension.tone} key={tag}>
                    {tag}
                  </span>
                ))}
              </span>
            </div>
          )
        })}
      </div>

      {(person.needText || person.contrib.types.length > 0) && (
        <div className="ecard-foot">
          {person.needText ? (
            <div>
              <b>在找</b> {person.needText}
            </div>
          ) : null}
          {person.contrib.types.length > 0 ? (
            <div>
              <b>可提供</b> {person.contrib.types.join('、')}
              {person.contrib.form ? `（${person.contrib.form}）` : ''}
            </div>
          ) : null}
        </div>
      )}
    </div>
  )
}

function MatchRow({
  rank,
  person,
  match,
  maxScore,
  onOpen,
}: {
  rank: number
  person: Participant
  match: MatchResult
  maxScore: number
  onOpen: () => void
}) {
  // 展示为「相对最强匹配的百分比」，原始分对用户没有意义
  const percent = maxScore > 0 ? Math.max(6, Math.round((match.score / maxScore) * 100)) : 0
  return (
    <button className="match-row" onClick={onOpen}>
      <span className="match-rank">{rank}</span>
      <span className="avatar">{person.name.slice(0, 1)}</span>
      <span className="match-main">
        <span className="match-name">
          {person.name}
          <span className="match-role">
            {person.title || personaLabel(person)}
            {person.company ? ` @ ${person.company}` : ''}
          </span>
        </span>
        <span className="match-tags">
          {match.reasons.slice(0, 3).map((reason) => (
            <span className="tag tag-green" key={reason}>
              {reason}
            </span>
          ))}
          {match.reasons.length === 0 ? <span className="muted">暂无共同点，可能就是最值得认识的那种</span> : null}
        </span>
      </span>
      <span className="match-score">
        <span className="match-bar">
          <span className="match-fill" style={{ width: percent + '%' }} />
        </span>
        <span className="match-num" title={'匹配分 ' + match.score}>{percent}</span>
      </span>
    </button>
  )
}

export default function Cards() {
  const { participants: all } = useApp()
  // 能看到自己（哪怕还在待确认），但推荐只用已确认的人
  const people = useMemo(() => all.filter((person) => person.status !== 'rejected'), [all])
  const confirmed = useMemo(() => confirmedParticipants(all), [all])
  const [meId, setMeId] = useState<string>(() => getCardMeId() ?? '')
  const [q, setQ] = useState('')
  const [industry, setIndustry] = useState('全部')
  const [stage, setStage] = useState('全部')
  const [interest, setInterest] = useState('全部')
  const [founderOnly, setFounderOnly] = useState(false)
  const [active, setActive] = useState<Participant | null>(null)
  const [faceToFace, setFaceToFace] = useState<Participant | null>(null)
  const [copied, setCopied] = useState('')

  const me = people.find((person) => person.id === meId) ?? people[0]

  const chooseMe = (id: string) => {
    setMeId(id)
    setCardMeId(id)
  }

  const ranked = useMemo(() => (me ? rankByMatch(me, confirmed) : []), [me, confirmed])

  const filtered = useMemo(() => {
    const keyword = q.trim().toLowerCase()
    return ranked.filter(({ person }) => {
      if (industry !== '全部' && person.industry !== industry) return false
      if (stage !== '全部' && person.companyStage !== (stage as CompanyStage)) return false
      if (founderOnly && !person.isFounder) return false
      if (interest !== '全部') {
        const has = INTEREST_DIMENSIONS.some((d) => person.interests[d.key].includes(interest))
        if (!has) return false
      }
      if (!keyword) return true
      return [person.name, person.company, person.title, person.program, person.industry, person.keywords.join(' ')]
        .join(' ')
        .toLowerCase()
        .includes(keyword)
    })
  }, [ranked, q, industry, stage, interest, founderOnly])

  const maxScore = ranked[0]?.match.score ?? 1

  const copyText = async (person: Participant) => {
    try {
      await navigator.clipboard.writeText(toCardText(person))
      setCopied(person.id)
      setTimeout(() => setCopied(''), 1500)
    } catch {
      window.prompt('手动复制：', toCardText(person))
    }
  }

  if (!me) {
    return (
      <Card className="pad">
        <Empty text="还没有任何报名数据。先去「报名」录入一位校友，名片会自动生成。" />
      </Card>
    )
  }

  return (
    <div className="stack">
      <Card className="pad">
        <SectionHead
          title="电子名片"
          desc="报名信息自动生成名片。只有勾选了公开意愿的字段才会出现。"
          action={
            <select className="input" style={{ width: 'auto' }} value={me.id} onChange={(e) => chooseMe(e.target.value)}>
              {people.map((person) => (
                <option key={person.id} value={person.id}>
                  我是 {person.name}（{person.code}）
                </option>
              ))}
            </select>
          }
        />

        {me.status !== 'confirmed' ? (
          <div className="notice">
            你的报名还在<strong>等待确认</strong>，名片已经生成；确认后才会出现在名帖墙和推荐里。
          </div>
        ) : null}

        <div className="cards-layout">
          <div className="printable">
            <CardFace person={me} />
          </div>

          <div className="card-actions">
            <div className="btn-row">
              <button className="btn btn-primary" onClick={() => copyText(me)}>
                {copied === me.id ? '已复制 ✓' : '复制名片文本'}
              </button>
              <button className="btn btn-ghost" onClick={() => downloadVCard(me)}>
                导出到通讯录 (.vcf)
              </button>
              <button className="btn btn-ghost" onClick={() => window.print()}>
                打印 / 存为 PDF
              </button>
              <button className="btn btn-ghost" onClick={() => setFaceToFace(me)}>
                面对面模式
              </button>
            </div>
            <p className="muted small">
              「面对面模式」会把名片放大到全屏，刚认识的时候直接举给对方看，比交换微信更快。
            </p>
            <div className="card-spec">
              <div className="card-spec-row">
                <span className="card-spec-key">身份</span>
                <span>职位 · 公司阶段 · 是否创始人 · 有无创业想法</span>
              </div>
              <div className="card-spec-row">
                <span className="card-spec-key">有目的</span>
                <span>想做的商务合作 · 想参加的商业活动 · 在找什么 · 能提供什么</span>
              </div>
              <div className="card-spec-row">
                <span className="card-spec-key">没目的</span>
                <span>非商务合作方向 · 非商业活动（徒步、读书会、亲子…）</span>
              </div>
              <div className="card-spec-row">
                <span className="card-spec-key">自动</span>
                <span>全部来自报名表，改信息回「报名」重新登记即可</span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      <Card className="pad">
        <SectionHead
          title="为你推荐"
          desc="按「商务合作 + 非商务兴趣 + 需求互补」综合打分，分越高越值得先聊。"
          action={<span className="muted">共 {ranked.length} 位</span>}
        />
        {ranked.length === 0 ? (
          <Empty text="还没有其他人。把链接发到群里，大家报名后这里就会自动排出来。" />
        ) : (
          <div className="match-list">
            {ranked.slice(0, 5).map(({ person, match }, index) => (
              <MatchRow
                key={person.id}
                rank={index + 1}
                person={person}
                match={match}
                maxScore={maxScore}
                onOpen={() => setActive(person)}
              />
            ))}
          </div>
        )}
      </Card>

      <Card className="pad">
        <SectionHead
          title="找人"
          desc="按行业、阶段、身份、兴趣标签筛。没目的也能筛出「周末一起徒步的人」。"
          action={<span className="muted">{filtered.length} / {ranked.length} 人</span>}
        />

        <div className="filter-bar filter-bar-4">
          <input className="input" placeholder="搜姓名 / 公司 / 职位 / 关键词" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="input" value={industry} onChange={(e) => setIndustry(e.target.value)}>
            <option value="全部">全部行业</option>
            {INDUSTRIES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <select className="input" value={stage} onChange={(e) => setStage(e.target.value)}>
            <option value="全部">全部阶段</option>
            {COMPANY_STAGES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <select className="input" value={interest} onChange={(e) => setInterest(e.target.value)}>
            <option value="全部">全部兴趣</option>
            {INTEREST_DIMENSIONS.map((dimension) => (
              <optgroup key={dimension.key} label={dimension.short}>
                {dimension.tags.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        <div className="btn-row" style={{ marginBottom: 12 }}>
          <button
            className={'btn btn-sm ' + (founderOnly ? 'btn-primary' : 'btn-ghost')}
            onClick={() => setFounderOnly((value) => !value)}
          >
            只看创始人
          </button>
        </div>

        {filtered.length === 0 ? (
          <Empty text="没有匹配的人，试试放宽条件。" />
        ) : (
          <div className="match-list">
            {filtered.map(({ person, match }, index) => (
              <MatchRow
                key={person.id}
                rank={index + 1}
                person={person}
                match={match}
                maxScore={maxScore}
                onOpen={() => setActive(person)}
              />
            ))}
          </div>
        )}
      </Card>

      <Modal open={active !== null} onClose={() => setActive(null)} title="电子名片">
        {active ? (
          <div className="stack">
            <CardFace person={active} />
            <div className="btn-row">
              <button className="btn btn-primary" onClick={() => copyText(active)}>
                {copied === active.id ? '已复制 ✓' : '复制名片文本'}
              </button>
              <button className="btn btn-ghost" onClick={() => downloadVCard(active)}>
                导出 .vcf
              </button>
              <button className="btn btn-ghost" onClick={() => setFaceToFace(active)}>
                面对面
              </button>
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal open={faceToFace !== null} onClose={() => setFaceToFace(null)} title="面对面 · 把这块给对方看">
        {faceToFace ? <CardFace person={faceToFace} large /> : null}
      </Modal>
    </div>
  )
}
