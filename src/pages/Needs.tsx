import { useState } from 'react'
import { tr } from '../i18n'
import { addNeed, helpNeed, useApp } from '../app/store'
import { NEED_COLOR, NEED_TYPES } from '../domain/config'
import type { NeedType } from '../domain/models'
import { Card, Empty, Field, SectionHead } from '../ui'

export default function Needs() {
  const { needs } = useApp()
  const [type, setType] = useState<NeedType>('找合作')
  const [text, setText] = useState('')
  const [name, setName] = useState('')
  const [contact, setContact] = useState('')

  const post = () => {
    if (!text.trim()) return
    addNeed({ authorId: null, authorName: name, type, text, contact })
    setText('')
    setContact('')
  }

  return (
    <div className="stack">
      <Card className="pad">
        <SectionHead
          title={tr("需求墙")}
          desc={tr("现场那块白板的电子版：写下你要找什么，别人可以点「我能帮」。")}
          action={<span className="muted">{needs.length} {tr("条")}</span>}
        />

        <div className="form-grid">
          <Field label={tr("需求类型")}>
            <select className="input" value={type} onChange={(e) => setType(e.target.value as NeedType)}>
              {NEED_TYPES.map((t) => (
                <option key={t} value={t}>{tr(t)}</option>
              ))}
            </select>
          </Field>
          <Field label={tr("署名")} hint={tr("可留空，显示为匿名校友")}>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={tr("例如：张靖 08 材料")} />
          </Field>
        </div>
        <Field label={tr("需求描述")} required>
          <textarea
            className="input textarea"
            rows={2}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={tr("例：找做 ADC 药物偶联的早期团队，可提供临床前 CRO 资源")}
          />
        </Field>
        <Field label={tr("联系方式")} hint={tr("可选")}>
          <input className="input" value={contact} onChange={(e) => setContact(e.target.value)} />
        </Field>
        <div className="btn-row">
          <button className="btn btn-primary" onClick={post}>{tr("贴到需求墙")}</button>
        </div>
      </Card>

      <Card className="pad">
        <SectionHead title={tr("墙上的需求")} desc={tr("「我能帮」按钮就是现场的破冰动作")} />
        {needs.length === 0 ? (
          <Empty text={tr("还没有需求。第一条往往最难，鼓励组织者先贴一条。")} />
        ) : (
          <div className="list">
            {needs.map((n) => (
              <div className="list-row need-row" key={n.id}>
                <span className={'tag tag-' + (NEED_COLOR[n.type] ?? 'gray')}>{tr(n.type)}</span>
                <div className="row-main">
                  <div className="row-title">{n.text}</div>
                  <div className="row-sub">
                    {n.authorName} · {new Date(n.createdAt).toLocaleDateString('zh-CN')}
                    {n.contact ? ' · ' + n.contact : ''}
                  </div>
                  {n.helpers.length > 0 ? <div className="row-hint">{tr("已响应：")}{n.helpers.join(" / ")}</div> : null}
                </div>
                <button
                  className="btn btn-sm btn-ghost"
                  onClick={() => {
                    const who = window.prompt(tr('留下你的名字或微信，方便对方找到你：'))
                    if (who && who.trim()) helpNeed(n.id, who.trim())
                  }}
                >{tr("我能帮")}</button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
