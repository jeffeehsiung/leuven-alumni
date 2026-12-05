import { useMemo, useState } from 'react'
import { tr, useI18n } from '../i18n'
import { useApp } from '../app/store'
import { confirmedParticipants } from '../app/selectors'
import { getCardMeId, setCardMeId } from '../app/prefs'
import { SAMPLE_PERSON } from '../domain/sample'
import {
  COMPANY_STAGES,
  INDUSTRIES,
  INTEREST_DIMENSIONS,
  NEED_TYPES,
  STARTUP_STAGES,
  type CompanyStage,
} from '../domain/config'
import type { Participant } from '../domain/models'
import { personaLabel, rankByMatch, type MatchResult } from '../domain/matching'
import { downloadVCard, toCardText } from '../data/vcard'
import { Card, Empty, Modal, SectionHead } from '../ui'
import CardFace from '../components/CardFace'
import EditProfile from '../components/EditProfile'

function renderReasons(match: MatchResult): string[] {
  const details = match.reasonDetails ?? []
  if (details.length === 0) return [...match.reasons]
  return details.map((reason) => {
    const tag = tr(reason.tag)
    switch (reason.kind) {
      case 'bizCollab': return `${tr('都想做')} · ${tag}`
      case 'bizEvent': return `${tr('都想参加')} · ${tag}`
      case 'socialCollab': return `${tr('共同关注')} · ${tag}`
      case 'socialEvent': return `${tr('都爱')} · ${tag}`
      case 'canHelp': return `${tr('TA 能提供你正在找的')}${tag}`
      default: return tag
    }
  })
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
          {renderReasons(match).slice(0, 3).map((reason) => (
            <span className="tag tag-green" key={reason}>
              {reason}
            </span>
          ))}
          {match.reasons.length === 0 ? <span className="muted">{tr("暂无共同点，可能就是最值得认识的那种")}</span> : null}
        </span>
      </span>
      <span className="match-score">
        <span className="match-bar">
          <span className="match-fill" style={{ width: percent + '%' }} />
        </span>
        <span className="match-num" title={tr('匹配分') + ' ' + match.score}>{percent}</span>
      </span>
    </button>
  )
}

export default function Cards({ go }: { go?: (tab: string) => void }) {
  const { tv } = useI18n()
  const { lang } = useI18n()
  const { participants: all } = useApp()
  // 能看到自己（哪怕还在待确认），但推荐只用已确认的人
  const people = useMemo(() => all.filter((person) => person.status !== 'rejected'), [all])
  const confirmed = useMemo(() => confirmedParticipants(all), [all])
  const [meId, setMeId] = useState<string>(() => getCardMeId() ?? '')
  const [q, setQ] = useState('')
  const [q2, setQ2] = useState('')
  const [industry, setIndustry] = useState('全部')
  const [stage, setStage] = useState('全部')
  const [interest, setInterest] = useState('全部')
  const [need, setNeed] = useState('全部')
  const [founderOnly, setFounderOnly] = useState(false)
  const [active, setActive] = useState<Participant | null>(null)
  const [faceToFace, setFaceToFace] = useState<Participant | null>(null)
  const [copied, setCopied] = useState('')
  const [editing, setEditing] = useState(false)

  // 示例名片：内容跟着语言走（只用于展示，不进 store、不参与匹配）
  const samplePerson = useMemo<Participant>(
    () => ({
      ...SAMPLE_PERSON,
      title: tr('算法工程师'),
      company: tr('某科技公司'),
      keywords: [tr('推荐系统'), tr('LLM 应用')],
      needText: tr('在找做推荐系统落地的伙伴，可以一起做 POC'),
      contrib: {
        ...SAMPLE_PERSON.contrib,
        note: tr('可以帮忙看推荐系统架构，也能对接几家大厂的算法团队'),
      },
    }),
    [lang],
  )

  const found = people.find((person) => person.id === meId) ?? people[0]
  const me = found ?? samplePerson
  const isSample = !found
  const [pickerOpen, setPickerOpen] = useState(false)

  const chooseMe = (id: string) => {
    setMeId(id)
    setCardMeId(id)
    setPickerOpen(false)
  }

  // 搜索式选择：人多也不用滚一长串
  const pickerResults = useMemo(() => {
    const keyword = q2.trim().toLowerCase()
    return people
      .filter((person) =>
        !keyword
          ? true
          : [person.name, person.code, person.company, person.title]
              .join(' ')
              .toLowerCase()
              .includes(keyword),
      )
      .slice(0, 8)
  }, [people, q2])

  const ranked = useMemo(() => (me ? rankByMatch(me, confirmed) : []), [me, confirmed])

  const filtered = useMemo(() => {
    const keyword = q.trim().toLowerCase()
    return ranked.filter(({ person }) => {
      if (industry !== '全部' && person.industry !== industry) return false
      if (stage !== '全部' && person.companyStage !== (stage as CompanyStage)) return false
      if (founderOnly && !person.isFounder) return false
      if (need !== '全部' && !person.needTypes.includes(need as (typeof NEED_TYPES)[number])) return false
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
  }, [ranked, q, industry, stage, interest, need, founderOnly])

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

  return (
    <div className="stack">
      <Card className="pad">
        <SectionHead
          title={tr("电子名片")}
          desc={tr("报名信息自动生成名片。只有勾选了公开意愿的字段才会出现。")}
          action={
            <button
              className="btn btn-ghost btn-sm"
              data-testid="card-picker-open"
              onClick={() => setPickerOpen(true)}
            >
              {isSample ? tr('示例名片') : `${me.name} · ${me.code}`} ▾
            </button>
          }
        />

        {isSample ? (
          <div className="notice">
            {tr('还没有人报名，这是示例名片。报名后这里会自动换成你自己的。')}
          </div>
        ) : null}

        {!isSample && me.status !== 'confirmed' ? (
          <div className="notice">
            {tv('你的报名还在{p}，名片已经生成；确认后才会出现在名帖墙和推荐里。', { p: tr('等待确认') })}
          </div>
        ) : null}

        <div className="cards-layout">
          <div className="printable">
            <CardFace person={me} />
          </div>

          <div className="card-actions">
            <div className="btn-row">
              {isSample ? (
                <>
                  <button className="btn btn-primary" data-testid="card-register" onClick={() => go?.('register')}>
                    {tr('报名参加这场活动')}
                  </button>
                  <button className="btn btn-ghost" data-testid="card-find-me" onClick={() => setPickerOpen(true)}>
                    {tr('我已经报名了，找我的名片')}
                  </button>
                </>
              ) : (
                <button className="btn btn-primary" data-testid="profile-edit" onClick={() => setEditing(true)}>
                  {tr('编辑我的名片')}
                </button>
              )}
              <button className="btn btn-ghost" onClick={() => copyText(me)}>
                {copied === me.id ? tr('已复制 ✓') : tr('复制名片文本')}
              </button>
              <button className="btn btn-ghost" onClick={() => downloadVCard(me)}>{tr("导出到通讯录 (.vcf)")}</button>
              <button className="btn btn-ghost" onClick={() => window.print()}>{tr("打印 / 存为 PDF")}</button>
              <button className="btn btn-ghost" onClick={() => setFaceToFace(me)}>{tr("面对面模式")}</button>
            </div>
            <p className="muted small">
              {tr('「面对面模式」会把名片放大到全屏，刚认识的时候直接举给对方看，比交换微信更快。')}
            </p>
            <div className="card-spec">
              <div className="card-spec-row">
                <span className="card-spec-key">{tr("身份")}</span>
                <span>{tr("职位 · 公司阶段 · 是否创始人 · 有无创业想法")}</span>
              </div>
              <div className="card-spec-row">
                <span className="card-spec-key">{tr("有目的")}</span>
                <span>{tr("想做的商务合作 · 想参加的商业活动 · 在找什么 · 能提供什么")}</span>
              </div>
              <div className="card-spec-row">
                <span className="card-spec-key">{tr("没目的")}</span>
                <span>{tr("非商务合作方向 · 非商业活动（徒步、读书会、亲子…）")}</span>
              </div>
              <div className="card-spec-row">
                <span className="card-spec-key">{tr("自动")}</span>
                <span>{tr("全部来自报名表，改信息回「报名」重新登记即可")}</span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      <Card className="pad">
        <SectionHead
          title={tr("为你推荐")}
          desc={tr("按「商务合作 + 非商务兴趣 + 需求互补」综合打分，分越高越值得先聊。")}
          action={<span className="muted">{tr('共')} {ranked.length}</span>}
        />
        {ranked.length === 0 ? (
          <Empty text={tr("还没有其他人。把链接发到群里，大家报名后这里就会自动排出来。")} />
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
          title={tr("找人")}
          desc={tr("按行业、阶段、身份、兴趣标签筛。没目的也能筛出「周末一起徒步的人」。")}
          action={<span className="muted">{filtered.length} / {ranked.length} {tr("人")}</span>}
        />

        <div className="filter-bar filter-bar-5">
          <input className="input" placeholder={tr("搜姓名 / 公司 / 职位 / 关键词")} value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="input" value={industry} onChange={(e) => setIndustry(e.target.value)}>
            <option value="全部">{tr("全部行业")}</option>
            {INDUSTRIES.map((item) => (
              <option key={item} value={item}>{tr(item)}</option>
            ))}
          </select>
          <select className="input" value={stage} onChange={(e) => setStage(e.target.value)}>
            <option value="全部">{tr("全部阶段")}</option>
            {COMPANY_STAGES.map((item) => (
              <option key={item} value={item}>{tr(item)}</option>
            ))}
          </select>
          <select className="input" value={need} onChange={(e) => setNeed(e.target.value)} data-testid="cards-need">
            <option value="全部">{tr("全部需求")}</option>
            {NEED_TYPES.map((type) => (
              <option key={type} value={type}>{tr(type)}</option>
            ))}
          </select>
          <select className="input" value={interest} onChange={(e) => setInterest(e.target.value)}>
            <option value="全部">{tr("全部兴趣")}</option>
            {INTEREST_DIMENSIONS.map((dimension) => (
              <optgroup key={dimension.key} label={tr(dimension.short)}>
                {dimension.tags.map((tag) => (
                  <option key={tag} value={tag}>{tr(tag)}</option>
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
            {tr('只看创始人')}
          </button>
        </div>

        {filtered.length === 0 ? (
          <Empty text={tr("没有匹配的人，试试放宽条件。")} />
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

      <Modal open={active !== null} onClose={() => setActive(null)} title={tr("电子名片")}>
        {active ? (
          <div className="stack">
            <CardFace person={active} />
            <div className="btn-row">
              <button className="btn btn-primary" onClick={() => copyText(active)}>
                {copied === active.id ? tr('已复制 ✓') : tr('复制名片文本')}
              </button>
              <button className="btn btn-ghost" onClick={() => downloadVCard(active)}>{tr("导出 .vcf")}</button>
              <button className="btn btn-ghost" onClick={() => setFaceToFace(active)}>
                {tr('面对面')}
              </button>
            </div>
          </div>
        ) : null}
      </Modal>

      <EditProfile key={me.id} open={editing} onClose={() => setEditing(false)} person={me} />


      <Modal open={pickerOpen} onClose={() => setPickerOpen(false)} title={tr('选择名片')}>
        <div className="stack">
          <input
            className="input"
            autoFocus
            data-testid="card-picker-search"
            placeholder={tr('搜名字 / 编号 / 公司')}
            value={q2}
            onChange={(e) => setQ2(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && pickerResults[0]) chooseMe(pickerResults[0].id)
            }}
          />
          <div className="picker-list">
            {pickerResults.length === 0 ? (
              <div className="empty">{tr('没找到这个人')}</div>
            ) : (
              pickerResults.map((person) => (
                <button
                  key={person.id}
                  className={'picker-row' + (person.id === me.id ? ' is-active' : '')}
                  data-testid="card-picker-item"
                  onClick={() => chooseMe(person.id)}
                >
                  <span className="picker-row-name">{person.name}</span>
                  <span className="picker-row-meta">
                    {person.code} · {tr(person.industry)}
                    {person.company ? ` · ${person.company}` : ''}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      </Modal>

      <Modal open={faceToFace !== null} onClose={() => setFaceToFace(null)} title={tr("面对面 · 把这块给对方看")}>
        {faceToFace ? <CardFace person={faceToFace} large /> : null}
      </Modal>
    </div>
  )
}
