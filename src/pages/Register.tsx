import { useState } from 'react'
import { addParticipant, useApp } from '../app/store'
import { CONTRIB_FORMS, CONTRIB_TYPES, DIETARY_HINTS, INDUSTRIES, NEED_TYPES, PROGRAM_HINTS } from '../domain/config'
import type { ContribForm, ContribType, NeedType, Participant } from '../domain/models'
import { Card, Field, SectionHead } from '../ui'

interface FormState {
  name: string
  cohort: string
  program: string
  company: string
  city: string
  industry: string
  keywords: string
  needTypes: NeedType[]
  needText: string
  contribTypes: ContribType[]
  contribForm: ContribForm | ''
  contribNote: string
  contact: string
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
  company: '',
  city: '上海',
  industry: '',
  keywords: '',
  needTypes: [],
  needText: '',
  contribTypes: [],
  contribForm: '',
  contribNote: '',
  contact: '',
  kids: 0,
  dietary: '无特殊要求',
  publishIndustry: true,
  publishCompany: true,
  publishContact: false,
}

export default function Register({ go }: { go: (id: string) => void }) {
  const { participants } = useApp()
  const [form, setForm] = useState<FormState>(EMPTY)
  const [error, setError] = useState('')
  const [done, setDone] = useState<Participant | null>(null)

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }))

  const toggleNeed = (t: NeedType) =>
    setForm((f) => ({
      ...f,
      needTypes: f.needTypes.includes(t) ? f.needTypes.filter((x) => x !== t) : [...f.needTypes, t],
    }))

  const toggleContrib = (t: ContribType) =>
    setForm((f) => ({
      ...f,
      contribTypes: f.contribTypes.includes(t)
        ? f.contribTypes.filter((x) => x !== t)
        : [...f.contribTypes, t],
    }))

  const submit = () => {
    if (!form.name.trim()) return setError('请填写姓名')
    if (!form.cohort.trim()) return setError('请填写届别，例如 2015')
    if (!form.industry) return setError('请选择行业 —— 这是现场匹配的关键字段')
    setError('')
    const result = addParticipant({
      name: form.name,
      cohort: form.cohort,
      program: form.program,
      company: form.company,
      city: form.city,
      industry: form.industry,
      keywords: form.keywords,
      needTypes: form.needTypes,
      needText: form.needText,
      contact: form.contact,
      kids: Number(form.kids) || 0,
      dietary: form.dietary,
      contrib: {
        types: form.contribTypes,
        form: form.contribForm,
        note: form.contribNote,
      },
      consent: {
        publishIndustry: form.publishIndustry,
        publishCompany: form.publishCompany,
        publishContact: form.publishContact,
      },
    })
    if (!result.ok) {
      return setError(result.error.map((issue) => issue.message).join('；'))
    }
    setDone(result.value)
    setForm(EMPTY)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  if (done) {
    return (
      <div className="stack">
        <Card className="pad center">
          <div className="success-mark">✓</div>
          <h2>登记成功</h2>
          <p className="muted">把这张名片截图发给校友，现场凭编号签到。</p>
          <div className="namecard">
            <div className="namecard-code">{done.code}</div>
            <div className="namecard-name">{done.name}</div>
            <div className="namecard-meta">
              {done.cohort} 届 · {done.program || '—'}
            </div>
            <div className="namecard-meta">{done.company || '—'}</div>
            <div className="tag-row">
              <span className="tag tag-blue">{done.industry}</span>
              {done.keywords.map((k) => (
                <span className="tag tag-gray" key={k}>
                  {k}
                </span>
              ))}
            </div>
            {done.contrib.types.length > 0 ? (
              <div className="tag-row">
                <span className="tag tag-green">愿贡献：{done.contrib.types.join('、')}</span>
              </div>
            ) : null}
          </div>
          <div className="btn-row center-row">
            <button className="btn btn-primary" onClick={() => setDone(null)}>
              继续登记下一位
            </button>
            <button className="btn btn-ghost" onClick={() => go('wall')}>
              查看名帖墙
            </button>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="stack">
      <Card className="pad">
        <SectionHead
          title="校友报名 / 现场登记"
          desc="带 * 的字段会直接决定现场能不能聊起来，建议全部必填。"
          action={<span className="muted">已有 {participants.length} 人</span>}
        />

        <div className="form-grid">
          <Field label="姓名" required>
            <input className="input" value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="例如：张靖" />
          </Field>
          <Field label="届别" required hint="毕业年份，例如 2008">
            <input className="input" value={form.cohort} onChange={(e) => set('cohort', e.target.value)} placeholder="2008" />
          </Field>
          <Field label="专业 / 学院">
            <select className="input" value={form.program} onChange={(e) => set('program', e.target.value)}>
              <option value="">请选择</option>
              {PROGRAM_HINTS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </Field>
          <Field label="公司 / 机构">
            <input className="input" value={form.company} onChange={(e) => set('company', e.target.value)} placeholder="例如：中芯国际" />
          </Field>
          <Field label="城市">
            <input className="input" value={form.city} onChange={(e) => set('city', e.target.value)} />
          </Field>
          <Field label="行业" required hint="选最贴近的一个，用于换桌与圆桌嘉宾筛选">
            <select className="input" value={form.industry} onChange={(e) => set('industry', e.target.value)}>
              <option value="">请选择</option>
              {INDUSTRIES.map((i) => (
                <option key={i} value={i}>
                  {i}
                </option>
              ))}
            </select>
          </Field>
          <Field label="关键词" hint="2–3 个，逗号分隔。例：光刻胶, 薄膜工艺">
            <input className="input" value={form.keywords} onChange={(e) => set('keywords', e.target.value)} placeholder="光刻胶, 薄膜工艺" />
          </Field>
          <Field label="随行儿童" hint="0 表示不带">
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

        <Field label="需求类型" hint="可多选，会同步出现在需求墙">
          <div className="chip-row">
            {NEED_TYPES.map((t) => (
              <button
                key={t}
                className={'chip' + (form.needTypes.includes(t) ? ' chip-on' : '')}
                onClick={() => toggleNeed(t)}
                type="button"
              >
                {t}
              </button>
            ))}
          </div>
        </Field>

        <Field label="一句话说清你要找什么" hint="越具体越容易被接住，例：找做 ADC 药物偶联的早期团队">
          <textarea
            className="input textarea"
            rows={3}
            value={form.needText}
            onChange={(e) => set('needText', e.target.value)}
            placeholder="我在找……"
          />
        </Field>

        <div className="contrib-box">
          <div className="contrib-title">
            如果我促成了一次商务合作，我愿意贡献什么
            <span className="muted">（选填，但填了会被优先推荐）</span>
          </div>
          <div className="chip-row">
            {CONTRIB_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                className={'chip' + (form.contribTypes.includes(t) ? ' chip-on-green' : '')}
                onClick={() => toggleContrib(t)}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="form-grid" style={{ marginTop: 14 }}>
            <Field label="贡献形式" hint="提前把边界说清楚，避免事后尴尬">
              <select className="input" value={form.contribForm} onChange={(e) => set('contribForm', e.target.value as ContribForm | '')}>
                <option value="">暂不确定</option>
                {CONTRIB_FORMS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="补充说明" hint="例：可以帮忙对接验证线，前提是技术指标对得上">
              <input
                className="input"
                value={form.contribNote}
                onChange={(e) => set('contribNote', e.target.value)}
                placeholder="具体能提供什么，有什么前提"
              />
            </Field>
          </div>
        </div>

        <div className="form-grid">
          <Field label="微信号 / 邮箱" hint="仅在本人授权后才会展示">
            <input className="input" value={form.contact} onChange={(e) => set('contact', e.target.value)} />
          </Field>
          <Field label="饮食禁忌">
            <select className="input" value={form.dietary} onChange={(e) => set('dietary', e.target.value)}>
              {DIETARY_HINTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="consent-box">
          <div className="consent-title">信息展示授权（GDPR / 个人信息保护法要求）</div>
          <label className="check-row">
            <input type="checkbox" checked={form.publishIndustry} onChange={(e) => set('publishIndustry', e.target.checked)} />
            同意在名帖墙展示我的行业标签
          </label>
          <label className="check-row">
            <input type="checkbox" checked={form.publishCompany} onChange={(e) => set('publishCompany', e.target.checked)} />
            同意展示公司名称
          </label>
          <label className="check-row">
            <input type="checkbox" checked={form.publishContact} onChange={(e) => set('publishContact', e.target.checked)} />
            同意展示联系方式（默认不公开）
          </label>
        </div>

        {error ? <div className="notice notice-warn">{error}</div> : null}

        <div className="btn-row">
          <button className="btn btn-primary" onClick={submit}>
            提交登记
          </button>
          <button className="btn btn-ghost" onClick={() => setForm(EMPTY)}>
            清空
          </button>
        </div>
      </Card>
    </div>
  )
}
