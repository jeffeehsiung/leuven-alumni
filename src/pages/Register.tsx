import { useEffect, useMemo, useState } from 'react'
import { tr, useI18n } from '../i18n'
import { addNotification, addParticipant, useApp } from '../app/store'
import { capacityInfo, confirmedParticipants } from '../app/selectors'
import { rankByMatch } from '../domain/matching'
import { notifyBackend, sendWelcomeEmail } from '../data/notify'
import { downloadVCard, toCardText } from '../data/vcard'
import CardFace from '../components/CardFace'
import { setCardMeId } from '../app/prefs'
import {
  COMPANY_STAGES,
  CONTRIB_FORMS,
  CONTRIB_TYPES,
  DIETARY_HINTS,
  INDUSTRIES,
  INTEREST_DIMENSIONS,
  NEED_TYPES,
  PROGRAM_HINTS,
  type CompanyStage,
  type ContribForm,
  type ContribType,
  type InterestKey,
} from '../domain/config'
import type { Interests, NeedType, Participant } from '../domain/models'
import { EMPTY_INTERESTS } from '../domain/models'
import { personaLabel } from '../domain/matching'
import { Card, Field, SectionHead } from '../ui'

interface FormState {
  name: string
  cohort: string
  program: string
  title: string
  company: string
  companyStage: CompanyStage
  city: string
  industry: string
  keywords: string
  isFounder: boolean
  hasStartupIdea: boolean
  startupIdeaNote: string
  interests: Interests
  needTypes: NeedType[]
  needText: string
  contribTypes: ContribType[]
  contribForm: ContribForm | ''
  contribNote: string
  contact: string
  email: string
  wechat: string
  kids: number
  dietary: string
  publishIndustry: boolean
  publishCompany: boolean
  publishContact: boolean
}

const EMPTY: FormState = {
  name: '',
  cohort: '',
  program: '',
  title: '',
  company: '',
  companyStage: '大型企业',
  city: '上海',
  industry: '',
  keywords: '',
  isFounder: false,
  hasStartupIdea: false,
  startupIdeaNote: '',
  interests: EMPTY_INTERESTS,
  needTypes: [],
  needText: '',
  contribTypes: [],
  contribForm: '',
  contribNote: '',
  contact: '',
  email: '',
  wechat: '',
  kids: 0,
  dietary: DIETARY_HINTS[0],
  publishIndustry: true,
  publishCompany: true,
  publishContact: false,
}

const DRAFT_KEY = 'leuven-register-draft'

function loadDraft(): { form: FormState; restored: boolean } {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    if (!raw) return { form: EMPTY, restored: false }
    const parsed = JSON.parse(raw) as Partial<FormState>
    const form = { ...EMPTY, ...parsed, interests: { ...EMPTY.interests, ...(parsed.interests ?? {}) } }
    return { form, restored: Boolean(form.name || form.industry) }
  } catch {
    return { form: EMPTY, restored: false }
  }
}

export default function Register({ go }: { go: (id: string) => void }) {
  const { t, tv, lang } = useI18n()
  const snapshot = useApp()
  const settings = snapshot.settings
  const { participants } = snapshot
  const capacity = capacityInfo(snapshot)
  const initial = useMemo(loadDraft, [])
  const defaultCity = lang === 'en' ? 'Shanghai' : '上海'
  const [form, setForm] = useState<FormState>({
    ...initial.form,
    city: initial.form.city === '上海' || !initial.form.city ? defaultCity : initial.form.city,
  })
  const [restored, setRestored] = useState(initial.restored)
  const [error, setError] = useState('')
  const [done, setDone] = useState<Participant | null>(null)
  const [mailState, setMailState] = useState<{ ok: boolean; channel: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const [lookup, setLookup] = useState('')
  const [claimed, setClaimed] = useState<string | null>(null)

  // 名录检索：按姓名、别名、届别，最多给 6 个候选
  const candidates = useMemo(() => {
    const keyword = lookup.trim().toLowerCase()
    if (keyword.length < 1) return []
    return snapshot.people
      .filter((person) =>
        [person.name, person.alias, person.wechat, person.cohort, person.company, person.keywords.join(' ')]
          .join(' ')
          .toLowerCase()
          .includes(keyword),
      )
      .slice(0, 6)
  }, [lookup, snapshot.people])

  const claim = (person: (typeof snapshot.people)[number]) => {
    setRestored(false)
    setClaimed(person.name)
    setLookup('')
    setForm({
      ...EMPTY,
      name: person.name,
      cohort: person.cohort,
      title: person.title,
      company: person.company,
      industry: person.industry,
      keywords: (person.keywords ?? []).join('、'),
      interests: { ...EMPTY.interests, ...(person.interests ?? {}) },
      needTypes: [...(person.needTypes ?? [])],
      needText: person.needText ?? '',
      contribTypes: [...(person.contrib?.types ?? [])],
      contribForm: person.contrib?.form ?? '',
      contribNote: person.contrib?.note ?? '',
      contact: person.contact,
      email: person.email,
      wechat: person.wechat,
      publishIndustry: person.consent?.publishIndustry ?? true,
      publishCompany: person.consent?.publishCompany ?? true,
      publishContact: person.consent?.publishContact ?? false,
    })
  }

  // 草稿自动保存：填到一半去接个电话、换个设备回来还能继续
  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(form))
    } catch {
      /* ignore quota */
    }
  }, [form])

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setRestored(false)
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const toggleIn = <T,>(list: readonly T[], item: T): T[] =>
    list.includes(item) ? list.filter((x) => x !== item) : [...list, item]

  const toggleInterest = (key: InterestKey, tag: string) =>
    setForm((prev) => ({
      ...prev,
      interests: { ...prev.interests, [key]: toggleIn(prev.interests[key], tag) },
    }))

  const submit = async () => {
    const result = await addParticipant({
      name: form.name,
      cohort: form.cohort,
      program: form.program,
      title: form.title,
      company: form.company,
      companyStage: form.companyStage,
      isFounder: form.isFounder,
      hasStartupIdea: form.hasStartupIdea,
      startupIdeaNote: form.startupIdeaNote,
      city: form.city,
      industry: form.industry,
      keywords: form.keywords,
      interests: form.interests,
      needTypes: form.needTypes,
      needText: form.needText,
      contact: form.contact,
      email: form.email,
      wechat: form.wechat,
      kids: Number(form.kids) || 0,
      dietary: form.dietary,
      contrib: { types: form.contribTypes, form: form.contribForm, note: form.contribNote },
      consent: {
        publishIndustry: form.publishIndustry,
        publishCompany: form.publishCompany,
        publishContact: form.publishContact,
      },
    })

    if (!result.ok) {
      setError(result.error.map((issue) => issue.message).join('；'))
      return
    }

    setError('')
    setDone(result.value)
    // 报名后「电子名片」默认显示自己，而不是列表里的第一个人
    setCardMeId(result.value.id)
    setForm(EMPTY)
    try {
      localStorage.removeItem(DRAFT_KEY)
    } catch {
      /* ignore */
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })

    // 通知后台：配置了 webhook 就走企业微信，否则记本地通知
    void notifyBackend(
      `新报名：${result.value.name}（${result.value.code}）`,
      `${result.value.company || '—'} · ${result.value.industry} · ${result.value.needTypes.join('/') || '无明确需求'}`,
    ).then((res) => {
      addNotification({
        channel: res.channel,
        title: `新报名：${result.value.name}（${result.value.code}）`,
        body: `${result.value.company || '—'} · ${result.value.industry}`,
        ok: res.ok,
      })
    })
    // 报名确认邮件（未配置 Resend 时不阻塞报名）
    void sendWelcomeEmail({
      to: result.value.email,
      name: result.value.name,
      code: result.value.code,
      eventTitle: snapshot.settings.eventName,
      eventDate: snapshot.settings.eventDate,
      venue: snapshot.settings.venue,
      cardUrl: window.location.origin + window.location.pathname,
    })
      .then((res) => {
        setMailState(res)
        addNotification({
          channel: res.channel,
          title: `报名确认邮件 → ${result.value.email}`,
          body: res.ok ? '已通过 Resend 发出' : '未配置邮件服务，仅记录日志',
          ok: res.ok,
        })
      })
      .catch(() => setMailState({ ok: false, channel: '邮件发送异常' }))
  }

  const matches = done
    ? rankByMatch(done, confirmedParticipants(participants)).slice(0, 3)
    : []

  if (done) {
    return (
      <div className="stack">
        <Card className="pad center">
          <div className="success-mark">✓</div>
          <h2>{done.status === 'waitlisted' ? tr('已进入候补名单') : tr('登记成功，电子名片已生成')}</h2>
          <p className="muted">
            {tr('名片已经生成，可保存到通讯录，也可以随时在「电子名片」页查看。')}
          </p>
          {mailState ? (
            <div className={mailState.ok ? 'notice' : 'notice notice-warn'} style={{ textAlign: 'left' }}>
              {mailState.ok
                ? `确认邮件已发送到 ${done.email}`
                : `邮件未发送（${mailState.channel}）。编号已保存，现场凭它签到。`}
            </div>
          ) : null}
          <div className="success-card">
            <CardFace person={done} />
          </div>
          <div className="btn-row center-row">
            <button
              className="btn btn-ghost btn-sm"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(toCardText(done))
                  setCopied(true)
                  setTimeout(() => setCopied(false), 1500)
                } catch {
                  window.prompt(tr('手动复制：'), toCardText(done))
                }
              }}
            >
              {copied ? tr('已复制 ✓') : tr('复制名片文本')}
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => downloadVCard(done)}>{tr("导出 .vcf")}</button>
            <button className="btn btn-ghost btn-sm" onClick={() => window.print()}>{tr("打印 / 存为 PDF")}</button>
          </div>
          <div className="btn-row center-row">
            <button className="btn btn-primary" onClick={() => setDone(null)}>{tr("继续登记下一位")}</button>
            <button className="btn btn-ghost" onClick={() => go('cards')}>{tr("看我的电子名片")}</button>
          </div>
          <p className="muted small" style={{ marginTop: 10 }}>{tr("名片在你的设备上生成，可导出 .vcf 保存，校友会不保存你的名片副本。")}</p>
          {matches.length > 0 ? (
            <div className="success-matches">
              <div className="success-matches-title">{tr("现在就能认识的人")}</div>
              {matches.map(({ person, match }) => (
                <div className="success-match-row" key={person.id}>
                  <b>{person.name}</b>
                  <span className="muted"> {person.title || person.companyStage} </span>
                  <span className="tag tag-green">{match.reasons[0] ?? tr('同行业')}</span>
                </div>
              ))}
            </div>
          ) : null}
        </Card>
      </div>
    )
  }

  return (
    <div className="stack">
      <div className="notice notice-soft" data-testid="registering-for">
        {tv('正在报名：{x}', {
          x: `${(lang === 'en' && settings.eventNameEn) || settings.eventName} · ${settings.eventDate}`,
        })}
      </div>
      <Card className="pad">
        <SectionHead
          title={t('校友报名 / 现场登记')}
          desc={t('填得越具体，匹配越准。表单会自动保存草稿，随时可以中断再回来。')}
          action={null}
        />

        {snapshot.people.length > 0 ? (
          <div className="lookup">
            <div className="field-label">{tr("已经在校友名录里？搜名字或届别，资料自动带出来")}</div>
            <input
              className="input"
              data-testid="reg-lookup"
              value={lookup}
              onChange={(e) => setLookup(e.target.value)}
              placeholder={`名录里有 ${snapshot.people.length} 人，输入姓名或届别…`}
            />
            {candidates.length > 0 ? (
              <div className="lookup-hits">
                {candidates.map((person) => (
                  <button key={person.id} className="lookup-hit" onClick={() => claim(person)}>
                    <span className="lookup-name">{person.name}</span>
                    <span className="muted small">
                      {tv('{c} 届 · {rest}', { c: person.cohort || '—', rest: person.company || tr(person.industry) })}
                    </span>
                  </button>
                ))}
              </div>
            ) : null}
            {claimed ? (
              <div className="notice" style={{ marginTop: 10 }}>
                {tv('已带出{name}的资料，确认或修改后提交即可，不用重新填。', { name: claimed })}
              </div>
            ) : null}
          </div>
        ) : null}

        {restored ? <div className="notice">{tr("已恢复上次未提交的草稿，继续填即可。")}</div> : null}

        <div className={'capacity-bar' + (capacity.full ? ' is-full' : '')}>
          <span>{capacity.full ? t('名额已满') : t('报名开放中')}</span>
          <span>
            {capacity.full
              ? t('现在提交会进入候补名单')
              : t('名额有限，报满即止')}
          </span>
        </div>

        <div className="form-grid">
          <Field label={t('姓名')} required>
            <input className="input" value={form.name} onChange={(e) => set('name', e.target.value)} placeholder={t('例如：张靖')} data-testid="reg-name" />
          </Field>
          <Field label={t('届别')} required hint={t('毕业年份，例如 2008')}>
            <input className="input" value={form.cohort} onChange={(e) => set('cohort', e.target.value)} placeholder={t('2008')} data-testid="reg-cohort" />
          </Field>
          <Field label={t('专业 / 学院')}>
            <select className="input" value={form.program} onChange={(e) => set('program', e.target.value)}>
              <option value="">{tr("请选择")}</option>
              {PROGRAM_HINTS.map((program) => (
                <option key={program} value={program}>{t(program)}</option>
              ))}
            </select>
          </Field>
          <Field label={t('职位')} hint={t('例：研发经理 / 创始人 / 副教授')}>
            <input className="input" value={form.title} onChange={(e) => set('title', e.target.value)} placeholder={t('研发经理')} />
          </Field>
          <Field label={t('公司 / 机构')}>
            <input className="input" value={form.company} onChange={(e) => set('company', e.target.value)} placeholder={t('例如：中芯国际')} data-testid="reg-company" />
          </Field>
          <Field label={t('公司阶段')} required hint={t('决定「新创」标签与匹配逻辑')}>
            <select
              className="input"
              value={form.companyStage}
              onChange={(e) => set('companyStage', e.target.value as CompanyStage)}
            >
              {COMPANY_STAGES.map((stage) => (
                <option key={stage} value={stage}>{t(stage)}</option>
              ))}
            </select>
          </Field>
          <Field label={t('城市')}>
            <input className="input" value={form.city} onChange={(e) => set('city', e.target.value)} />
          </Field>
          <Field label={t('行业')} required hint={t('选最贴近的一个，用于换桌与匹配')}>
            <select className="input" data-testid="reg-industry" value={form.industry} onChange={(e) => set('industry', e.target.value)}>
              <option value="">{tr("请选择")}</option>
              {INDUSTRIES.map((industry) => (
                <option key={industry} value={industry}>{t(industry)}</option>
              ))}
            </select>
          </Field>
          <Field label={t('关键词')} hint={t('2–3 个，逗号分隔。例：光刻胶, 薄膜工艺')}>
            <input className="input" value={form.keywords} onChange={(e) => set('keywords', e.target.value)} placeholder={t('光刻胶, 薄膜工艺')} />
          </Field>
          <Field label={t('随行儿童')} hint={t('0 表示不带')}>
            <input
              className="input"
              type="number"
              min={0}
              max={6}
              value={form.kids}
              onChange={(e) => set('kids', Number(e.target.value))}
            />
          </Field>
        </div>

        <div className="identity-row">
          <label className="check-row">
            <input type="checkbox" checked={form.isFounder} onChange={(e) => set('isFounder', e.target.checked)} />{tr("我是创始人")}</label>
          <label className="check-row">
            <input
              type="checkbox"
              checked={form.hasStartupIdea}
              onChange={(e) => set('hasStartupIdea', e.target.checked)}
            />{tr("我有创业想法")}</label>
          {form.hasStartupIdea ? (
            <input
              className="input"
              style={{ flex: 1, minWidth: 220 }}
              value={form.startupIdeaNote}
              onChange={(e) => set('startupIdeaNote', e.target.value)}
              placeholder={t('一句话说清：做什么、缺什么')}
            />
          ) : null}
        </div>

        {INTEREST_DIMENSIONS.map((dimension) => (
          <Field key={dimension.key} label={t(dimension.label)} hint={t('可多选，会直接进入名片与匹配')}>
            <div className="chip-row">
              {dimension.tags.map((tag) => (
                <button
                  key={t(tag)}
                  type="button"
                  className={
                    'chip' + (form.interests[dimension.key].includes(tag) ? ' chip-on chip-on-' + dimension.tone : '')
                  }
                  onClick={() => toggleInterest(dimension.key, tag)}
                >{t(tag)}</button>
              ))}
            </div>
          </Field>
        ))}

        <Field label={t('需求类型')} hint={t('可多选，会同步出现在需求墙')}>
          <div className="chip-row">
            {NEED_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                className={'chip' + (form.needTypes.includes(type) ? ' chip-on' : '')}
                onClick={() => set('needTypes', toggleIn(form.needTypes, type))}
              >{t(type)}</button>
            ))}
          </div>
        </Field>

        <Field label={t('一句话说清你要找什么')} hint={t('越具体越容易被接住，例：找做 ADC 药物偶联的早期团队')}>
          <textarea
            className="input textarea"
            rows={3}
            value={form.needText}
            onChange={(e) => set('needText', e.target.value)}
            placeholder={t('我在找……')}
          />
        </Field>

        <div className="contrib-box">
          <div className="contrib-title">{tr("如果我促成了一次商务合作，我愿意贡献什么")}<span className="muted">{tr("（选填，但填了会被优先推荐）")}</span>
          </div>
          <div className="chip-row">
            {CONTRIB_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                className={'chip' + (form.contribTypes.includes(type) ? ' chip-on-green' : '')}
                onClick={() => set('contribTypes', toggleIn(form.contribTypes, type))}
              >{t(type)}</button>
            ))}
          </div>

          <div className="form-grid" style={{ marginTop: 14 }}>
            <Field label={t('贡献形式')} hint={t('提前把边界说清楚，避免事后尴尬')}>
              <select
                className="input"
                value={form.contribForm}
                onChange={(e) => set('contribForm', e.target.value as ContribForm | '')}
              >
                <option value="">{tr("暂不确定")}</option>
                {CONTRIB_FORMS.map((form_) => (
                  <option key={form_} value={form_}>{t(form_)}</option>
                ))}
              </select>
            </Field>
            <Field label={t('补充说明')} hint={t('例：可以帮忙对接验证线，前提是技术指标对得上')}>
              <input
                className="input"
                value={form.contribNote}
                onChange={(e) => set('contribNote', e.target.value)}
                placeholder={t('具体能提供什么，有什么前提')}
              />
            </Field>
          </div>
        </div>

        <div className="form-grid">
          <Field label={t('邮箱')} required hint={t('报名确认会发到这里，不对外公开')}>
            <input
              className="input"
              type="email"
              data-testid="reg-email"
              value={form.email}
              onChange={(e) => set('email', e.target.value)}
              placeholder={t('you@example.com')}
            />
          </Field>
          <Field label={t('微信号')} required hint={t('只用于和校友名录对上，不对外展示；微信里「我」页面可以看到')}>
            <input
              className="input"
              data-testid="reg-wechat"
              value={form.wechat}
              onChange={(e) => set('wechat', e.target.value)}
              placeholder={t('例如：zhangwei2012')}
            />
          </Field>
          <Field label={t('公开联系方式（选填）')} hint={t('名片上展示，留微信/手机都行')}>
            <input className="input" value={form.contact} onChange={(e) => set('contact', e.target.value)} />
          </Field>
        </div>

        <Field label={t('饮食禁忌')}>
          <select className="input" value={form.dietary} onChange={(e) => set('dietary', e.target.value)}>
            {DIETARY_HINTS.map((item) => (
              <option key={item} value={item}>{t(item)}</option>
            ))}
          </select>
        </Field>

        <div className="consent-box">
          <div className="consent-title">{tr("信息展示授权（GDPR / 个人信息保护法要求）")}</div>
          <label className="check-row">
            <input type="checkbox" checked={form.publishIndustry} onChange={(e) => set('publishIndustry', e.target.checked)} />{tr("同意在名帖墙展示我的行业标签")}</label>
          <label className="check-row">
            <input type="checkbox" checked={form.publishCompany} onChange={(e) => set('publishCompany', e.target.checked)} />{tr("同意展示公司名称")}</label>
          <label className="check-row">
            <input type="checkbox" checked={form.publishContact} onChange={(e) => set('publishContact', e.target.checked)} />{tr("同意展示联系方式（默认不公开）")}</label>
        </div>

        {error ? <div className="notice notice-warn">{error}</div> : null}

        <div className="btn-row">
          <button className="btn btn-primary" data-testid="reg-submit" onClick={submit}>{tr("提交登记")}</button>
          <button className="btn btn-ghost" onClick={() => setForm(EMPTY)}>{tr("清空")}</button>
        </div>
      </Card>
    </div>
  )
}
