import { useMemo, useState } from 'react'
import { tr, useI18n } from '../i18n'
import { useApp, claimPerson } from '../app/store'
import { INDUSTRIES, NEED_TYPES } from '../domain/config'
import type { PersonRecord } from '../domain/models'
import { Field, Modal } from '../ui'

/**
 * 认领：名錄里已经有这一行（批量导入的占位），本人来补全。
 * 不需要报名，也不产生报名记录。
 */
export default function ClaimProfile({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const { tv } = useI18n()
  const { people } = useApp()
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<PersonRecord | null>(null)
  const [error, setError] = useState('')
  const [done, setDone] = useState('')
  const [form, setForm] = useState({
    wechat: '', title: '', company: '', industry: '', keywords: '', needTypes: [] as string[], needText: '',
  })

  const hits = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    if (!keyword) return []
    return people
      .filter((person) =>
        [person.name, person.alias, person.cohort, person.company, person.wechat]
          .join(' ')
          .toLowerCase()
          .includes(keyword),
      )
      .slice(0, 8)
  }, [query, people])

  const pick = (person: PersonRecord) => {
    setPicked(person)
    setError('')
    setForm({
      wechat: person.wechat,
      title: person.title,
      company: person.company,
      industry: person.industry,
      keywords: person.keywords.join('、'),
      needTypes: [...person.needTypes],
      needText: person.needText,
    })
  }

  const toggle = (list: string[], value: string) =>
    list.includes(value) ? list.filter((item) => item !== value) : [...list, value]

  const save = () => {
    if (!picked) return
    const result = claimPerson(picked.id, {
      wechat: form.wechat,
      title: form.title,
      company: form.company,
      industry: form.industry,
      keywords: form.keywords.split(/[,，、\s]+/).filter(Boolean),
      needTypes: form.needTypes as PersonRecord['needTypes'],
      needText: form.needText,
    })
    if (!result.ok) {
      setError(result.error ?? '保存失败')
      return
    }
    setDone(picked.name)
    setTimeout(() => {
      setDone('')
      setPicked(null)
      setQuery('')
      onClose()
    }, 1200)
  }

  return (
    <Modal open={open} onClose={onClose} title={tr("认领我的资料")} wide>
      {done ? (
        <div className="stack center">
          <div className="success-mark">✓</div>
          <h3>{tv('{a}，资料已认领', { a: done })}</h3>
          <p className="muted small">{tr("以后报名活动时，搜自己就能直接带出这些信息。")}</p>
        </div>
      ) : !picked ? (
        <div className="stack">
          <p className="muted small">
            {tr('校友会从微信群里导入了成员名单。搜一下有没有你，认领后补上微信号， 以后报名不用重填。')}
          </p>
          <Field label={tr("搜你自己")} hint={tr("姓名、届别、公司都行")}>
            <input
              className="input"
              data-testid="claim-search"
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={tr("例如：张伟 或 2012")}
            />
          </Field>
          {query && hits.length === 0 ? (
            <div className="notice">{tr("没找到。可能是还没导入，或者名字写法不同（可以试试届别或公司）。")}</div>
          ) : null}
          <div className="lookup-hits">
            {hits.map((person) => (
              <button key={person.id} className="lookup-hit" onClick={() => pick(person)}>
                <span className="lookup-name">
                  {person.name}
                  {person.claimedAt ? <span className="tag tag-green" style={{ marginLeft: 8 }}>{tr("已认领")}</span> : null}
                </span>
                <span className="muted small">
                  {tv('{c} 届 · {rest}', { c: person.cohort || '—', rest: person.company || tr(person.industry) })}
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="stack">
          <div className="notice">
            {tv('正在认领：{name}（{c} 届）。 不是你？点下面的「换一个人」。', {
              name: picked.name,
              c: picked.cohort || tr('届别未知'),
            })}
          </div>

          <Field label={tr("微信号")} required hint={tr("用来确认这行是你，不对外展示")}>
            <input
              className="input"
              data-testid="claim-wechat"
              value={form.wechat}
              onChange={(event) => setForm({ ...form, wechat: event.target.value })}
              placeholder={tr("例如：zhangwei2012")}
            />
          </Field>

          <div className="form-grid">
            <Field label={tr("职位")}>
              <input className="input" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
            </Field>
            <Field label={tr("公司")}>
              <input className="input" value={form.company} onChange={(event) => setForm({ ...form, company: event.target.value })} />
            </Field>
          </div>

          <Field label={tr("行业")}>
            <select className="input" value={form.industry} onChange={(event) => setForm({ ...form, industry: event.target.value })}>
              <option value="">{tr("请选择")}</option>
              {INDUSTRIES.map((industry) => (
                <option key={industry} value={industry}>{industry}</option>
              ))}
            </select>
          </Field>

          <Field label={tr("关键词")} hint={tr("用顿号分隔，会出现在名帖墙和匹配理由里")}>
            <input className="input" value={form.keywords} onChange={(event) => setForm({ ...form, keywords: event.target.value })} />
          </Field>

          <Field label={tr("我现在想找什么")}>
            <div className="chip-row">
              {NEED_TYPES.map((type) => (
                <button
                  key={type}
                  className={'chip' + (form.needTypes.includes(type) ? ' chip-on' : '')}
                  onClick={() => setForm({ ...form, needTypes: toggle(form.needTypes, type) })}
                >
                  {type}
                </button>
              ))}
            </div>
          </Field>

          <Field label={tr("一句话说清需求")}>
            <textarea
              className="input textarea"
              rows={2}
              value={form.needText}
              onChange={(event) => setForm({ ...form, needText: event.target.value })}
            />
          </Field>

          {error ? <div className="notice notice-warn">{error}</div> : null}

          <div className="btn-row">
            <button className="btn btn-primary" data-testid="claim-save" onClick={save}>
              {tr('认领并保存')}
            </button>
            <button className="btn btn-ghost" onClick={() => { setPicked(null); setError('') }}>{tr("换一个人")}</button>
          </div>
        </div>
      )}
    </Modal>
  )
}
