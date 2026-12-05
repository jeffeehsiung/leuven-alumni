import { useState } from 'react'
import { tr } from '../i18n'
import { useApp, updateProfile } from '../app/store'
import {
  CONTRIB_FORMS,
  CONTRIB_TYPES,
  INTEREST_DIMENSIONS,
  NEED_TYPES,
} from '../domain/config'
import type { Participant } from '../domain/models'
import { Field, Modal } from '../ui'

/**
 * 报名之后自己改资料：需求、兴趣、关键词、职位、可见性、贡献意愿。
 * 只改自己的，改不了编号和状态。
 */
export default function EditProfile({
  open,
  onClose,
  person,
}: {
  open: boolean
  onClose: () => void
  person: Participant
}) {
  const { needs } = useApp()
  const [form, setForm] = useState(() => ({
    keywords: person.keywords.join('、'),
    needTypes: [...person.needTypes] as string[],
    needText: person.needText,
    title: person.title,
    company: person.company,
    wechat: person.wechat,
    industry: person.industry,
    interests: {
      bizCollab: [...person.interests.bizCollab],
      bizEvent: [...person.interests.bizEvent],
      socialCollab: [...person.interests.socialCollab],
      socialEvent: [...person.interests.socialEvent],
    } as Record<string, string[]>,
    contribTypes: [...person.contrib.types] as string[],
    contribForm: person.contrib.form as string,
    consent: { ...person.consent },
  }))
  const [saved, setSaved] = useState(false)

  const toggle = (list: string[], value: string): string[] =>
    list.includes(value) ? list.filter((item) => item !== value) : [...list, value]

  const save = () => {
    updateProfile(person.id, {
      keywords: form.keywords.split(/[,，、\s]+/).filter(Boolean),
      needTypes: form.needTypes as Participant['needTypes'],
      needText: form.needText,
      title: form.title,
      company: form.company,
      wechat: form.wechat,
      industry: form.industry,
      interests: form.interests as unknown as Participant['interests'],
      contrib: {
        types: form.contribTypes as Participant['contrib']['types'],
        form: form.contribForm as Participant['contrib']['form'],
        note: person.contrib.note,
      },
      consent: form.consent,
    })
    setSaved(true)
    setTimeout(() => {
      setSaved(false)
      onClose()
    }, 900)
  }

  return (
    <Modal open={open} onClose={onClose} title={tr("编辑我的信息")} wide>
      <div className="stack">
        <p className="muted small">
          {tr('改完立刻生效，名帖墙、匹配推荐和需求墙都会跟着更新。编号和报名状态不在这里改。')}
          {needs.some((item) => item.authorId === person.id) ? tr('（你在需求墙上的帖子会同步更新）') : ''}
        </p>

        <div className="form-grid">
          <Field label={tr("职位")}>
            <input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </Field>
          <Field label={tr("公司")}>
            <input className="input" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
          </Field>
        </div>

        <Field label={tr("微信号")} hint={tr("用于把你和校友名录对上，不对外展示")}>
          <input className="input" value={form.wechat} onChange={(e) => setForm({ ...form, wechat: e.target.value })} />
        </Field>

        <Field label={tr("关键词")} hint={tr("用顿号或逗号分隔，会出现在名帖墙和匹配理由里")}>
          <input className="input" value={form.keywords} onChange={(e) => setForm({ ...form, keywords: e.target.value })} />
        </Field>

        <Field label={tr("我现在想找什么")}>
          <div className="chip-row">
            {NEED_TYPES.map((type) => (
              <button
                key={type}
                className={'chip' + (form.needTypes.includes(type) ? ' chip-on' : '')}
                onClick={() => setForm({ ...form, needTypes: toggle(form.needTypes, type) })}
              >
                {tr(type)}
              </button>
            ))}
          </div>
        </Field>

        <Field label={tr("一句话说清需求")}>
          <textarea
            className="input textarea"
            rows={2}
            value={form.needText}
            onChange={(e) => setForm({ ...form, needText: e.target.value })}
          />
        </Field>

        {INTEREST_DIMENSIONS.map((dimension) => (
          <Field key={dimension.key} label={tr(dimension.label)}>
            <div className="chip-row">
              {dimension.tags.map((tag) => (
                <button
                  key={tag}
                  className={'chip' + (form.interests[dimension.key]?.includes(tag) ? ' chip-on' : '')}
                  onClick={() =>
                    setForm({
                      ...form,
                      interests: {
                        ...form.interests,
                        [dimension.key]: toggle(form.interests[dimension.key] ?? [], tag),
                      },
                    })
                  }
                >
                  {tr(tag)}
                </button>
              ))}
            </div>
          </Field>
        ))}

        <Field label={tr("我能帮什么")}>
          <div className="chip-row">
            {CONTRIB_TYPES.map((type) => (
              <button
                key={type}
                className={'chip' + (form.contribTypes.includes(type) ? ' chip-on' : '')}
                onClick={() => setForm({ ...form, contribTypes: toggle(form.contribTypes, type) })}
              >
                {tr(type)}
              </button>
            ))}
          </div>
        </Field>

        <Field label={tr("愿意投入的时间")}>
          <select
            className="input"
            value={form.contribForm}
            onChange={(e) => setForm({ ...form, contribForm: e.target.value })}
          >
            <option value="">{tr("暂不方便")}</option>
            {CONTRIB_FORMS.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </Field>

        <Field label={tr("对外可见")} hint={tr("联系方式默认不展示，勾了才公开")}>
          <div className="chip-row">
            {([
              ['publishIndustry', tr('行业')],
              ['publishCompany', tr('公司')],
              ['publishContact', tr('联系方式')],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                className={'chip' + (form.consent[key] ? ' chip-on' : '')}
                onClick={() => setForm({ ...form, consent: { ...form.consent, [key]: !form.consent[key] } })}
              >
                {label}
              </button>
            ))}
          </div>
        </Field>

        <div className="btn-row">
          <button className="btn btn-primary" data-testid="profile-save" onClick={save}>
            {saved ? tr('已保存 ✓') : tr('保存')}
          </button>
          <button className="btn btn-ghost" onClick={onClose}>{tr("取消")}</button>
        </div>
      </div>
    </Modal>
  )
}
