import { useMemo, useState } from 'react'
import { tr } from '../i18n'
import { toggleCheckIn, useApp } from '../app/store'
import { Card, Empty, Progress, SectionHead, Stat } from '../ui'

export default function CheckIn() {
  const { participants } = useApp()
  const [q, setQ] = useState('')

  const checked = participants.filter((p) => p.checkedInAt)
  const list = useMemo(() => {
    const kw = q.trim().toLowerCase()
    const sorted = [...participants].sort((a, b) => {
      if (!!a.checkedInAt !== !!b.checkedInAt) return a.checkedInAt ? -1 : 1
      return a.code.localeCompare(b.code)
    })
    if (!kw) return sorted
    return sorted.filter((p) => (p.name + p.code + p.company).toLowerCase().includes(kw))
  }, [participants, q])

  return (
    <div className="stack">
      <div className="grid grid-3">
        <Stat label={tr("应到")} value={participants.length} />
        <Stat label={tr("已签到")} value={checked.length} />
        <Stat label={tr("签到率")} value={participants.length ? Math.round((checked.length / participants.length) * 100) + '%' : '—'} />
      </div>

      <Card className="pad">
        <SectionHead
          title={tr("现场签到")}
          desc={tr("搜姓名或编号，点一下即签到。建议两位志愿者各管一条队。")}
          action={<div style={{ minWidth: 200 }}><Progress value={checked.length} max={Math.max(participants.length, 1)} /></div>}
        />
        <input
          className="input input-lg"
          placeholder={tr("输入姓名 / 编号 / 公司，例如 L-003")}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          autoFocus
        />

        {list.length === 0 ? (
          <Empty text={tr("没找到，检查一下名字或编号。")} />
        ) : (
          <div className="list">
            {list.map((p) => (
              <div className="list-row" key={p.id}>
                <span className="code-chip">{p.code}</span>
                <div className="row-main">
                  <div className="row-title">
                    {p.name} · {p.cohort} {tr("届")}
                  </div>
                  <div className="row-sub">
                    {tr(p.program) || '—'} · {p.company || '—'}
                  </div>
                </div>
                <span className="tag tag-gray">{tr(p.industry)}</span>
                {p.kids > 0 ? <span className="tag tag-amber">{tr("带")} {p.kids} {tr("娃")}</span> : null}
                <button
                  className={'btn btn-sm ' + (p.checkedInAt ? 'btn-ghost' : 'btn-primary')}
                  onClick={() => toggleCheckIn(p.id)}
                >
                  {p.checkedInAt ? tr('撤销') : tr('签到')}
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
