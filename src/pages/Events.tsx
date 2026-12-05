import { useMemo, useState } from 'react'
import { getLang, tr, useI18n } from '../i18n'
import {
  addFeedback, addNotification, addSponsor, approveEvent,
  createEvent, proposeEvent, removeEvent, setEventPosterStyle, updateEventDetails, useApp,
} from '../app/store'
import { parseEventText, type ParsedEvent } from '../domain/importEvent'
import { recognizeImage } from '../data/ocr'
import { importEventFromUrl } from '../data/importUrl'
import { DEAL_OPTIONS, EVENT_KINDS, ROLES, ROLE_LABEL, SCORE_LABELS, SPONSOR_AMOUNTS, isOrganizer, sponsorBand } from '../domain/config'
import type { EventItem } from '../domain/models'
import { useRole } from '../app/roles'
import { Card, Empty, Field, Modal, SectionHead, Tag } from '../ui'
import PosterStudio from '../components/PosterStudio'

/**
 * 跳到报名页，并把「要报哪一场」写进 URL。
 * 控制台是按 slug 载入一份快照的，所以换 slug 就等于换活动。
 */
function openRegister(slug: string) {
  if (!slug) return
  const url = new URL(window.location.href)
  url.searchParams.set('event', slug)
  url.searchParams.set('tab', 'register')
  window.location.href = url.toString()
}

function eventText(event: EventItem): { title: string; venue: string; summary: string } {
  const en = getLang() === 'en'
  return {
    title: en && event.titleEn ? event.titleEn : event.title,
    venue: en && event.venueEn ? event.venueEn : event.venue,
    summary: en && event.summaryEn ? event.summaryEn : event.summary,
  }
}

function EventCard({ event, onOpen }: { event: EventItem; onOpen: () => void }) {
  const upcoming = event.status === 'upcoming'
  return (
    <button className={'event-card' + (upcoming ? ' event-card-upcoming' : '')} onClick={onOpen}>
      <div className="event-top">
        <span className={'event-status ' + (upcoming ? 'is-upcoming' : 'is-past')}>
          {upcoming ? tr(tr('即将到来')) : tr(tr('已结束'))}
        </span>
        <span className="event-date">{event.date}</span>
      </div>
      <div className="event-title">{eventText(event).title}</div>
      <div className="event-meta">{eventText(event).venue} · {tr('容量')} {event.capacity}</div>
      <div className="event-summary">{eventText(event).summary}</div>
      {event.recap ? (
        <div className="event-recap-row">
          {event.recap.photoCount > 0 ? (
            <span className="tag tag-gray">{event.recap.photoCount} {tr('张照片')}</span>
          ) : null}
          <span className="tag tag-gray">{tr(tr('百度网盘'))}</span>
          <span className="event-link">{tr("查看回顾 →")}</span>
        </div>
      ) : (
        <div className="event-recap-row">
          <span className="event-link">{tr("报名 / 详情 →")}</span>
        </div>
      )}
    </button>
  )
}

export default function Events({
  go,
  allEvents = [],
}: {
  go: (id: string) => void
  allEvents?: { slug: string; name: string; date: string; venue?: string; capacity?: number }[]
}) {
  const { lang, tv } = useI18n()
  const { events, participants, feedback, sponsors: allSponsors, settings } = useApp()
  const confirmedSponsors = allSponsors.filter(
    (item) => item.status === 'confirmed' || item.status === 'paid',
  )
  const role = useRole()
  const [copiedCode, setCopiedCode] = useState(false)
  const [detail, setDetail] = useState<EventItem | null>(null)
  const [reviewFor, setReviewFor] = useState<EventItem | null>(null)
  const [sponsorOpen, setSponsorOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [sponsorAmount, setSponsorAmount] = useState<number>(500)
  const [customAmount, setCustomAmount] = useState('')
  const [sponsorForm, setSponsorForm] = useState({ company: '', contact: '', message: '', logoUrl: '' })
  const [sponsorError, setSponsorError] = useState('')
  const [sponsorDone, setSponsorDone] = useState(false)
  const [reviewForm, setReviewForm] = useState({
    attended: true,
    goalScore: 4,
    businessDeal: 'maybe' as 'yes' | 'maybe' | 'no',
    circleScore: 4,
    icebreakScore: 3,
    canHelp: '',
    suggestion: '',
  })
  const [reviewDone, setReviewDone] = useState(false)
  const [proposeOpen, setProposeOpen] = useState(false)
  const [proposeDone, setProposeDone] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [importText, setImportText] = useState('')
  const [importBusy, setImportBusy] = useState('')
  const [parsed, setParsed] = useState<ParsedEvent | null>(null)
  const [draft, setDraft] = useState({ title: '', date: '', venue: '', capacity: 40, kind: tr('年度聚会'), summary: '' })
  const [created, setCreated] = useState('')
  const [posterFor, setPosterFor] = useState<EventItem | null>(null)
  const [importError, setImportError] = useState('')
  const [importUrl, setImportUrl] = useState('')
  const [urlBusy, setUrlBusy] = useState(false)
  const [proposeForm, setProposeForm] = useState({
    title: '', date: '', venue: '', capacity: 20, kind: tr('行业沙龙'), summary: '', hostName: '', hostContact: '',
  })


  // 快照里的 events 只属于当前活动；全局列表保证「任何一场活动下都能看到全部活动」
  const merged = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10)
    const fromApi = allEvents
      .filter((item) => !events.some((event) => event.slug === item.slug))
      .map((item) => ({
        id: item.slug,
        slug: item.slug,
        title: item.name,
        date: item.date,
        venue: item.venue ?? '',
        capacity: item.capacity ?? 0,
        status: item.date >= today ? 'upcoming' : 'past',
        summary: '',
        kind: '年度聚会',
        hostName: '',
        hostContact: '',
        recap: null,
        posterStyle: '',
        theme: '',
        greeting: '',
        checkInTime: '',
        startTime: '',
        endTime: '',
        dressCode: '',
        notes: '',
      }))
    return [...events, ...fromApi] as EventItem[]
  }, [events, allEvents])

  const upcoming = useMemo(() => merged.filter((e) => e.status === 'upcoming'), [merged])
  const past = useMemo(() => merged.filter((e) => e.status === 'past'), [merged])
  const proposed = useMemo(() => merged.filter((e) => e.status === 'proposed'), [merged])
  const isManager = isOrganizer(role)
  const canPropose = role !== 'observer'

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      window.prompt('手动复制提取码：', code)
    }
  }

  const effectiveAmount = customAmount ? Number(customAmount) || 0 : sponsorAmount
  const band = sponsorBand(effectiveAmount)

  const contactLooksValid = (value: string): boolean => {
    const text = value.trim()
    if (!text) return false
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(text) || /^[A-Za-z0-9][A-Za-z0-9_.-]{3,29}$/.test(text)
  }

  const submitSponsor = () => {
    if (!sponsorForm.company.trim()) return
    if (effectiveAmount <= 0) return
    const contact = sponsorForm.contact.trim()
    if (!contactLooksValid(contact)) {
      setSponsorError('请填微信号或邮箱，否则后续没法对接赞助权益')
      return
    }
    setSponsorError('')
    addSponsor({
      company: sponsorForm.company.trim(),
      contact: sponsorForm.contact.trim(),
      message: sponsorForm.message.trim(),
      amount: effectiveAmount,
      tier: band.name,
      logoUrl: sponsorForm.logoUrl.trim(),
    })
    addNotification({
      channel: '赞助意向',
      title: `新的赞助意向：${sponsorForm.company}（${band.name}）`,
      body: `金额：¥${effectiveAmount.toLocaleString('zh-CN')}｜联系人：${sponsorForm.contact || '—'}｜权益：${band.perks.join('、')}`,
      ok: true,
    })
    setSponsorDone(true)
  }

  const submitReview = () => {
    if (!reviewFor) return
    addFeedback({
      eventId: reviewFor.id,
      participantId: null,
      attended: reviewForm.attended,
      goalScore: reviewForm.goalScore,
      businessDeal: reviewForm.businessDeal,
      circleScore: reviewForm.circleScore,
      icebreakScore: reviewForm.icebreakScore,
      canHelp: reviewForm.canHelp,
      suggestion: reviewForm.suggestion,
    })
    addNotification({
      channel: '活动反馈',
      title: '收到一条活动反馈',
      body: `目标达成 ${reviewForm.goalScore}/5 · 破冰 ${reviewForm.icebreakScore}/5 · 商务合作：${reviewForm.businessDeal}`,
      ok: true,
    })
    setReviewDone(true)
  }

  return (
    <div className="stack">
      <Card className="pad">
        <SectionHead
          title={tr("活动中心")}
          desc={tr("往届回顾、报名入口、赞助都在这里。回顾内容含百度网盘原图与提取码。")}
          action={
            <div className="btn-row">
              {isManager ? (
                <button className="btn btn-ghost btn-sm" data-testid="import-open" onClick={() => setImportOpen(true)}>
                  {tr('智能导入活动')}
                </button>
              ) : null}
              {canPropose ? (
                <button className="btn btn-ghost btn-sm" data-testid="propose-open" onClick={() => setProposeOpen(true)}>{tr("发起一个活动")}</button>
              ) : null}
              <button className="btn btn-ghost btn-sm" data-testid="sponsor-open" onClick={() => setSponsorOpen(true)}>{tr("我要赞助")}</button>
            </div>
          }
        />

        <div className="event-grid">
          {upcoming.map((event) => (
            <EventCard key={event.id} event={event} onOpen={() => setDetail(event)} />
          ))}
        </div>

        {proposed.length > 0 ? (
          <>
            <div className="event-section-title">{tr("校友发起的活动 · 待审核")} {proposed.length}</div>
            <div className="event-grid">
              {proposed.map((event) => (
                <div className="event-card event-card-proposed" key={event.id}>
                  <div className="event-top">
                    <span className="event-status is-proposed">{tr("待审核")}</span>
                    <span className="event-date">{event.date}</span>
                  </div>
                  <div className="event-title">{eventText(event).title}</div>
                  <div className="event-meta">{eventText(event).venue} · {tr("发起人")} {event.hostName} · {tr(event.kind)}</div>
                  <div className="event-summary">{eventText(event).summary}</div>
                  {isManager ? (
                    <div className="btn-row" style={{ marginTop: 6 }}>
                      <button className="btn btn-sm btn-primary" onClick={() => approveEvent(event.id)}>{tr("通过")}</button>
                      <button className="btn btn-sm btn-danger" onClick={() => removeEvent(event.id)}>{tr("不通过")}</button>
                    </div>
                  ) : (
                    <div className="event-recap-row"><span className="muted small">{tr("等待理事会确认")}</span></div>
                  )}
                </div>
              ))}
            </div>
          </>
        ) : null}

        <div className="event-section-title">{tr("往届回顾")}</div>
        <div className="event-grid">
          {past.length === 0 ? <Empty text={tr("还没有往届活动。")} /> : null}
          {past.map((event) => (
            <EventCard key={event.id} event={event} onOpen={() => setDetail(event)} />
          ))}
        </div>
      </Card>

      {/* 活动详情 */}
      <Modal
        open={detail !== null}
        onClose={() => setDetail(null)}
        title={detail ? eventText(detail).title : ''}
      >
        {detail ? (
          <div className="stack">
            <div className="event-detail-meta">
              {detail.date} · {eventText(detail).venue} · {tr('容量')} {detail.capacity}
              <span className={'tag ' + (detail.status === 'upcoming' ? 'tag-blue' : 'tag-gray')} style={{ marginLeft: 8 }}>
                {detail.status === 'upcoming' ? tr('即将到来') : tr('已结束')}
              </span>
            </div>
            <p className="muted small">{eventText(detail).summary}</p>

            {detail.recap ? (
              <div className="recap-box">
                <div className="recap-title">{tr("活动回顾")}</div>
                <p className="recap-text">{detail.recap.text}</p>
                <div className="tag-row">
                  {detail.recap.highlights.map((item) => (
                    <Tag key={item} color="blue">{item}</Tag>
                  ))}
                </div>
                <div className="recap-links">
                  {detail.recap.links && detail.recap.links.length > 0 ? (
                    detail.recap.links.map((link, index) => (
                      <div className="recap-link-row" key={link.url}>
                        <a className="btn btn-sm btn-ghost" href={link.url} target="_blank" rel="noreferrer">
                          {tr('打开百度网盘')} {index + 1}
                        </a>
                        <button className="btn btn-sm btn-ghost" onClick={() => copyCode(link.code)}>
                          {tr('提取码')} {link.code} {copied ? '✓' : `· ${tr('复制')}`}
                        </button>
                      </div>
                    ))
                  ) : (
                    <>
                      <a className="btn btn-sm btn-ghost" href={detail.recap.netdiskUrl} target="_blank" rel="noreferrer">
                        {tr('打开百度网盘')}
                      </a>
                      <button className="btn btn-sm btn-ghost" onClick={() => copyCode(detail.recap!.netdiskCode)}>
                        {tr('提取码')} {detail.recap.netdiskCode} {copied ? '✓' : `· ${tr('复制')}`}
                      </button>
                    </>
                  )}
                </div>
                <div className="btn-row" style={{ marginTop: 14 }}>
                  <button className="btn btn-sm btn-primary" onClick={() => { setReviewFor(detail); setDetail(null) }}>
                    {tr('填写活动反馈')}
                  </button>
                </div>
              </div>
            ) : (
              <div className="btn-row">
                {isManager ? (
                  <button className="btn btn-primary" onClick={() => { setPosterFor(detail); setDetail(null) }}>
                    {tr('生成海报')}
                  </button>
                ) : null}
                {role === 'observer' ? (
                  <div className="notice notice-warn">{tr("你还在观望 —— 报名需要先加入校友会。可先看往届回顾。")}</div>
                ) : (
                  <button
                    className="btn btn-ghost"
                    data-testid="event-register"
                    onClick={() => {
                      setDetail(null)
                      if (detail.slug) openRegister(detail.slug)
                      else go('register')
                    }}
                  >
                    {tr('立即报名')}
                  </button>
                )}
              </div>
            )}
          </div>
        ) : null}
      </Modal>

      <PosterStudio
        key={posterFor?.id ?? 'none'}
        open={posterFor !== null}
        onClose={() => setPosterFor(null)}
        sponsors={confirmedSponsors.map((item) => ({ name: item.company, logoUrl: item.logoUrl }))}
        savedStyleId={posterFor?.posterStyle ?? ''}
        onStyleChange={(styleId) => {
          if (posterFor) setEventPosterStyle(posterFor.id, styleId)
        }}
        onDetailsChange={(patch) => {
          if (!posterFor) return
          const { host, ...rest } = patch
          updateEventDetails(posterFor.id, {
            ...rest,
            ...(host !== undefined ? { hostName: host } : {}),
          })
        }}
        event={{
          slug: posterFor?.slug ?? '',
          title: posterFor?.title ?? '',
          titleEn: settings.eventNameEn ?? '',
          venueEn: settings.venueEn ?? '',
          date: posterFor?.date ?? '',
          venue: posterFor?.venue ?? '',
          kind: posterFor?.kind ?? '',
          host: posterFor ? tr(posterFor.hostName) : '',
          summary: posterFor?.summary ?? '',
          theme: posterFor?.theme ?? '',
          greeting: posterFor?.greeting ?? '',
          checkInTime: posterFor?.checkInTime ?? '',
          startTime: posterFor?.startTime ?? '',
          endTime: posterFor?.endTime ?? '',
          dressCode: posterFor?.dressCode ?? '',
          notes: posterFor?.notes ?? '',
        }}
      />

      {/* 智能导入 */}
      <Modal open={importOpen} onClose={() => { setImportOpen(false); setParsed(null); setImportError('') }} title={tr("智能导入活动")}>
        {created ? (
          <div className="stack center">
            <div className="success-mark">✓</div>
            <h3>{tr("活动已创建")}</h3>
            <p className="muted small">{created} {tr("已经出现在「即将到来」，可以直接报名。")}</p>
            <button className="btn btn-ghost" onClick={() => { setImportOpen(false); setCreated(''); setParsed(null); setImportText('') }}>{tr("关闭")}</button>
          </div>
        ) : (
          <div className="stack">
            <p className="muted small">
              {tr("把海报上的文字粘进来，或者直接上传海报图片。识别后所有字段都能改，不会直接上架。")}
            </p>

            <Field label={tr("① 粘贴活动链接")} hint={tr("目前支持活动行（huodongxing.com）")}>
              <div className="url-import">
                <input
                  className="input"
                  data-testid="import-url"
                  value={importUrl}
                  onChange={(e) => setImportUrl(e.target.value)}
                  placeholder="https://www.huodongxing.com/event/..."
                />
                <button
                  className="btn btn-ghost"
                  data-testid="import-url-run"
                  disabled={urlBusy || !importUrl.trim()}
                  onClick={async () => {
                    setImportError('')
                    setUrlBusy(true)
                    const result = await importEventFromUrl(importUrl.trim())
                    setUrlBusy(false)
                    if (!result.ok) {
                      setImportError(result.error)
                      return
                    }
                    const d = result.draft
                    setParsed({
                      title: d.title,
                      date: d.date,
                      time: d.time,
                      venue: d.venue,
                      price: d.price,
                      capacity: d.capacity,
                      kind: tr('年度聚会'),
                      summary: d.summary,
                      hits: [tr('标题'), tr('日期'), tr('时间'), tr('地点'), tr('人数'), tr('票价')].filter((_, i) =>
                        [d.title, d.date, d.time, d.venue, d.capacity, d.price][i],
                      ),
                    })
                    setDraft({
                      title: d.title,
                      date: d.date,
                      venue: d.venue,
                      capacity: d.capacity || 40,
                      kind: tr('年度聚会'),
                      summary: [
                        d.time && `时间 ${d.time}${d.endTime ? '-' + d.endTime : ''}`,
                        d.price && `¥${d.price}`,
                        d.registered && `对方已报名 ${d.registered} 人`,
                        d.summary,
                      ]
                        .filter(Boolean)
                        .join(' · '),
                    })
                  }}
                >
                  {urlBusy ? tr('抓取中…') : tr('从链接识别')}
                </button>
              </div>
            </Field>

            <Field label={tr("② 粘贴文字（从海报或聊天记录里复制）")}>
              <textarea
                className="input textarea"
                rows={5}
                data-testid="import-text"
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder={tr("例如：BELGIAN Christmas / THURSDAY DECEMBER 10th - 19H00 / MENU 268 RMB / 上海市静安区南京西路1266号")}
              />
            </Field>

            <Field label={tr("③ 或者上传海报图片")} hint={tr("识别在本机完成，图片不会上传")}>
              <input
                className="input"
                type="file"
                accept="image/*"
                data-testid="import-image"
                onChange={async (event) => {
                  const file = event.target.files?.[0]
                  if (!file) return
                  setImportError('')
                  try {
                    const text = await recognizeImage(file, setImportBusy)
                    setImportText(text)
                    const result = parseEventText(text)
                    setParsed(result)
                    setDraft({
                      title: result.title,
                      date: result.date,
                      venue: result.venue,
                      capacity: result.capacity || 40,
                      kind: result.kind,
                      summary: [result.time && `${tr('时间')} ${result.time}`, result.price && `¥${result.price}`, result.summary]
                        .filter(Boolean)
                        .join(' · '),
                    })
                  } catch (error) {
                    setImportError(error instanceof Error ? error.message : tr('识别失败'))
                  } finally {
                    setImportBusy('')
                  }
                }}
              />
            </Field>

            {importBusy ? <div className="notice">{importBusy}</div> : null}
            {importError ? <div className="notice notice-warn">{importError}</div> : null}

            <button
              className="btn btn-primary"
              data-testid="import-parse"
              onClick={() => {
                const result = parseEventText(importText)
                setParsed(result)
                setDraft({
                  title: result.title,
                  date: result.date,
                  venue: result.venue,
                  capacity: result.capacity || 40,
                  kind: result.kind,
                  summary: [result.time && `${tr('时间')} ${result.time}`, result.price && `¥${result.price}`, result.summary]
                    .filter(Boolean)
                    .join(' · '),
                })
              }}
            >
              {tr('识别文字')}
            </button>

            {parsed ? (
              <div className="import-preview">
                <div className="import-hits">
                  {tr('识别到：')}{parsed.hits.map((h) => tr(h)).join(' / ') || tr('没什么把握')}
                </div>
                <div className="form-grid">
                  <label className="field">
                    <span className="field-label">{tr("活动名称")}</span>
                    <input className="input" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
                  </label>
                  <label className="field">
                    <span className="field-label">{tr("日期")}</span>
                    <input className="input" type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
                  </label>
                  <label className="field">
                    <span className="field-label">{tr("地点")}</span>
                    <input className="input" value={draft.venue} onChange={(e) => setDraft({ ...draft, venue: e.target.value })} />
                  </label>
                  <label className="field">
                    <span className="field-label">{tr("人数上限")}</span>
                    <input className="input" type="number" value={draft.capacity} onChange={(e) => setDraft({ ...draft, capacity: Number(e.target.value) })} />
                  </label>
                  <label className="field">
                    <span className="field-label">{tr("形式")}</span>
                    <select className="input" value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value })}>
                      {EVENT_KINDS.map((kind) => <option key={kind} value={kind}>{kind}</option>)}
                    </select>
                  </label>
                </div>
                <label className="field">
                  <span className="field-label">{tr("简介")}</span>
                  <textarea className="input textarea" rows={2} value={draft.summary} onChange={(e) => setDraft({ ...draft, summary: e.target.value })} />
                </label>
                <button
                  className="btn btn-primary"
                  data-testid="import-create"
                  onClick={() => {
                    if (!draft.title.trim() || !draft.date) return
                    createEvent({ ...draft, hostName: tr('校友会'), hostContact: '' })
                    addNotification({
                      channel: tr('活动导入'),
                      title: `智能导入：${draft.title}`,
                      body: `${draft.date} · ${draft.venue}`,
                      ok: true,
                    })
                    setCreated(draft.title)
                  }}
                >
                  {tr('创建活动')}
                </button>
              </div>
            ) : null}
          </div>
        )}
      </Modal>

      {/* 发起活动 */}
      <Modal open={proposeOpen} onClose={() => setProposeOpen(false)} title={tr("发起一个活动")}>
        {proposeDone ? (
          <div className="stack center">
            <div className="success-mark">✓</div>
            <h3>{tr("已提交给理事会")}</h3>
            <p className="muted small">{tr("通过后会自动出现在「即将到来」，并开启报名。")}</p>
            <button className="btn btn-ghost" onClick={() => { setProposeOpen(false); setProposeDone(false) }}>{tr("关闭")}</button>
          </div>
        ) : (
          <div className="stack">
            <p className="muted small">
              {tr('校友会只负责审核、宣传与报名入口；场地、内容、现场都由发起人自己搞定。 一年 6 场小活动，每人负责一场，比 4 个志愿者扛一整年更可持续。')}
            </p>
            <Field label={tr("活动名称")} required>
              <input className="input" data-testid="propose-title" value={proposeForm.title} onChange={(e) => setProposeForm({ ...proposeForm, title: e.target.value })} placeholder={tr("例：半导体设备闭门沙龙")} />
            </Field>
            <div className="form-grid">
              <Field label={tr("日期")}>
                <input className="input" type="date" value={proposeForm.date} onChange={(e) => setProposeForm({ ...proposeForm, date: e.target.value })} />
              </Field>
              <Field label={tr("形式")}>
                <select className="input" value={proposeForm.kind} onChange={(e) => setProposeForm({ ...proposeForm, kind: e.target.value })}>
                  {EVENT_KINDS.map((kind) => <option key={kind} value={kind}>{kind}</option>)}
                </select>
              </Field>
              <Field label={tr("地点")}>
                <input className="input" value={proposeForm.venue} onChange={(e) => setProposeForm({ ...proposeForm, venue: e.target.value })} placeholder={tr("例：上海 · 张江")} />
              </Field>
              <Field label={tr("人数上限")}>
                <input className="input" type="number" min={2} max={300} value={proposeForm.capacity} onChange={(e) => setProposeForm({ ...proposeForm, capacity: Number(e.target.value) })} />
              </Field>
            </div>
            <Field label={tr("一句话说明")}>
              <textarea className="input textarea" rows={2} value={proposeForm.summary} onChange={(e) => setProposeForm({ ...proposeForm, summary: e.target.value })} />
            </Field>
            <div className="form-grid">
              <Field label={tr("发起人")}>
                <input className="input" value={proposeForm.hostName} onChange={(e) => setProposeForm({ ...proposeForm, hostName: e.target.value })} placeholder={tr("姓名 + 届别")} />
              </Field>
              <Field label={tr("联系方式")}>
                <input className="input" value={proposeForm.hostContact} onChange={(e) => setProposeForm({ ...proposeForm, hostContact: e.target.value })} />
              </Field>
            </div>
            <button
              className="btn btn-primary"
              data-testid="propose-submit"
              onClick={() => {
                if (!proposeForm.title.trim()) return
                proposeEvent(proposeForm)
                addNotification({
                  channel: tr('活动发起'),
                  title: tv('新的活动提案：{t}', { t: proposeForm.title }),
                  body: `${proposeForm.hostName || tr('匿名')} · ${proposeForm.kind} · ${proposeForm.date}`,
                  ok: true,
                })
                setProposeDone(true)
              }}
            >
              {tr('提交给理事会')}
            </button>
          </div>
        )}
      </Modal>

      {/* 赞助意向 */}
      <Modal open={sponsorOpen} onClose={() => setSponsorOpen(false)} title={tr("赞助校友会")}>
        {sponsorDone ? (
          <div className="stack center">
            <div className="success-mark">✓</div>
            <h3>{tr("已收到意向")}</h3>
            <p className="muted small">{tr("我们会通过你留下的联系方式跟进，并同步到后台通知。")}</p>
            <button className="btn btn-ghost" onClick={() => { setSponsorOpen(false); setSponsorDone(false) }}>{tr("关闭")}</button>
          </div>
        ) : (
          <div className="stack">
            <Field label={tr("想支持多少")} hint={tr("50 元也是一份心意，名字照样上墙")}>
              <div className="sponsor-amounts">
                {SPONSOR_AMOUNTS.map((amount) => (
                  <button
                    key={amount}
                    className={
                      'sponsor-amount' +
                      (!customAmount && sponsorAmount === amount ? ' is-active' : '')
                    }
                    onClick={() => { setSponsorAmount(amount); setCustomAmount('') }}
                  >
                    ¥{amount >= 10000 ? amount / 1000 + 'k' : amount.toLocaleString('zh-CN')}
                  </button>
                ))}
              </div>
              <div className="sponsor-custom">
                <input
                  className="input"
                  inputMode="numeric"
                  placeholder={tr("或输入任意金额")}
                  value={customAmount}
                  onChange={(e) => setCustomAmount(e.target.value.replace(/[^0-9]/g, ''))}
                />
                <span className="muted small">{tr("回车不用按，直接填下面的信息")}</span>
              </div>
            </Field>

            <div className="band-card">
              <div className="band-head">
                <span className="band-name">{band.name}</span>
                <span className="band-amount">¥{effectiveAmount.toLocaleString('zh-CN')}</span>
              </div>
              <div className="tag-row">
                {band.perks.map((perk) => (
                  <span className="tag tag-blue" key={perk}>{perk}</span>
                ))}
              </div>
            </div>
            <Field label={tr("公司 / 机构")} required>
              <input className="input" data-testid="sponsor-company" value={sponsorForm.company} onChange={(e) => setSponsorForm({ ...sponsorForm, company: e.target.value })} />
            </Field>
            <Field label={tr("联系人（微信 / 邮箱）")} required hint={tr("必填。后续对接赞助权益、开票、Logo 都要靠它")}>
              <input
                className="input"
                data-testid="sponsor-contact"
                value={sponsorForm.contact}
                onChange={(e) => { setSponsorForm({ ...sponsorForm, contact: e.target.value }); setSponsorError('') }}
                placeholder={tr("微信号或邮箱")}
              />
            </Field>
            <Field label={tr("公司 Logo 图片地址")} hint={tr("可选。确认后会出现在活动海报上，建议正方形 PNG，背景透明")}>
              <input
                className="input"
                data-testid="sponsor-logo"
                value={sponsorForm.logoUrl}
                onChange={(e) => setSponsorForm({ ...sponsorForm, logoUrl: e.target.value })}
                placeholder="https://..."
              />
            </Field>
            <Field label={tr("想支持什么")}>
              <textarea className="input textarea" rows={2} value={sponsorForm.message} onChange={(e) => setSponsorForm({ ...sponsorForm, message: e.target.value })} />
            </Field>
            {sponsorError ? <div className="notice notice-warn">{sponsorError}</div> : null}
            <button
              className="btn btn-primary"
              data-testid="sponsor-submit"
              disabled={!sponsorForm.company.trim() || !contactLooksValid(sponsorForm.contact)}
              onClick={submitSponsor}
            >
              {tr('提交意向')}
            </button>
          </div>
        )}
      </Modal>

      {/* 活动反馈 */}
      <Modal open={reviewFor !== null} onClose={() => setReviewFor(null)} title={tr("活动反馈")}>
        {reviewDone ? (
          <div className="stack center">
            <div className="success-mark">✓</div>
            <h3>{tr("谢谢你的反馈")}</h3>
            <p className="muted small">{tr("你的「可被帮助方式」会进入校友能力地图，其他校友可以直接找到你。")}</p>
            <button className="btn btn-ghost" onClick={() => setReviewFor(null)}>{tr("关闭")}</button>
          </div>
        ) : (
          <div className="stack">
            <Field label={tr("你参加了吗")}>
              <div className="chip-row">
                <button className={'chip' + (reviewForm.attended ? ' chip-on' : '')} onClick={() => setReviewForm({ ...reviewForm, attended: true })}>{tr("参加了")}</button>
                <button className={'chip' + (!reviewForm.attended ? ' chip-on' : '')} onClick={() => setReviewForm({ ...reviewForm, attended: false })}>{tr("没来")}</button>
              </div>
            </Field>

            <Field label={tr("这次活动达到你的目的了吗")}>
              <div className="chip-row">
                {SCORE_LABELS.map((label, index) => (
                  <button
                    key={label}
                    className={'chip' + (reviewForm.goalScore === index + 1 ? ' chip-on' : '')}
                    onClick={() => setReviewForm({ ...reviewForm, goalScore: index + 1 })}
                  >
                    {index + 1} · {label}
                  </button>
                ))}
              </div>
            </Field>

            <Field label={tr("有没有促成商务合作")}>
              <div className="chip-row">
                {DEAL_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    className={'chip' + (reviewForm.businessDeal === option.value ? ' chip-on' : '')}
                    onClick={() => setReviewForm({ ...reviewForm, businessDeal: option.value })}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </Field>

            <Field label={tr("有没有拓展到新的交友圈")}>
              <div className="chip-row">
                {SCORE_LABELS.map((label, index) => (
                  <button
                    key={label}
                    className={'chip' + (reviewForm.circleScore === index + 1 ? ' chip-on' : '')}
                    onClick={() => setReviewForm({ ...reviewForm, circleScore: index + 1 })}
                  >
                    {index + 1}
                  </button>
                ))}
              </div>
            </Field>

            <Field label={tr("有没有感觉被人帮你破冰")}>
              <div className="chip-row">
                {SCORE_LABELS.map((label, index) => (
                  <button
                    key={label}
                    className={'chip' + (reviewForm.icebreakScore === index + 1 ? ' chip-on' : '')}
                    onClick={() => setReviewForm({ ...reviewForm, icebreakScore: index + 1 })}
                  >
                    {index + 1}
                  </button>
                ))}
              </div>
            </Field>

            <Field label={tr("你希望别人怎么来找你帮忙")} hint={tr("会进入校友能力地图，公开给已确认的校友")}>
              <textarea
                className="input textarea"
                rows={2}
                value={reviewForm.canHelp}
                onChange={(e) => setReviewForm({ ...reviewForm, canHelp: e.target.value })}
                placeholder={tr("例：可以帮做半导体设备的同学对接中芯的验证线")}
              />
            </Field>

            <Field label={tr("最该改进的一件事")}>
              <textarea
                className="input textarea"
                rows={2}
                value={reviewForm.suggestion}
                onChange={(e) => setReviewForm({ ...reviewForm, suggestion: e.target.value })}
              />
            </Field>

            <div className="btn-row">
              <button className="btn btn-primary" onClick={submitReview}>{tr("提交反馈")}</button>
              <span className="muted small">{tv('已有 {n} 条反馈', { n: feedback.length })}</span>
            </div>
          </div>
        )}
      </Modal>

      <Card className="pad">
        <SectionHead title={tr("你想以什么身份参与")} desc={tr("不同角色看到的页面不同，可以在右上角切换。")} />
        <div className="role-grid">
          {ROLES.map((item) => (
            <div className={'role-card' + (role === item ? ' is-active' : '')} key={item}>
              <div className="role-name">{tr(ROLE_LABEL[item])}</div>
              {item === 'admin' ? (
                <div className="role-hint">
                  {tr('点这里试试管理者的视角——很多志愿者就是这么开始的')}
                  <button
                    className="role-code"
                    data-testid="copy-passcode"
                    onClick={() => {
                      void navigator.clipboard?.writeText('kuleuven')
                      setCopiedCode(true)
                      setTimeout(() => setCopiedCode(false), 1500)
                    }}
                  >
                    {copiedCode ? tr('已复制') : `${tr('演示口令：kuleuven')}`}
                  </button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}
