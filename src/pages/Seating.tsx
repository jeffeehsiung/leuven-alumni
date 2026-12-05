import { useMemo, useState } from 'react'
import { tr, useI18n } from '../i18n'
import { buildSeating, industryDiversityScore, type RoundPlan } from '../domain/seating'
import { updateSettings, useApp } from '../app/store'
import { confirmedParticipants } from '../app/selectors'
import { Card, Empty, SectionHead } from '../ui'

export default function Seating() {
  const { tv } = useI18n()
  const { participants: all, settings } = useApp()
  const participants = confirmedParticipants(all)
  const [plans, setPlans] = useState<RoundPlan[]>([])
  const [genAt, setGenAt] = useState('')

  const capacity = settings.tables * settings.seatsPerTable
  const overflow = Math.max(0, participants.length - capacity)

  const diversity = useMemo(() => industryDiversityScore(plans), [plans])

  const generate = () => {
    setPlans(buildSeating(participants, settings.tables, settings.seatsPerTable, settings.rounds))
    setGenAt(new Date().toLocaleTimeString('zh-CN'))
  }

  return (
    <div className="stack">
      <Card className="pad">
        <SectionHead
          title={tr("换桌分组")}
          desc={tr("算法会同时避开「同行业扎堆」「同公司同桌」「和刚聊过的人再撞见」。")}
          action={<button className="btn btn-primary" onClick={generate}>{tr("生成方案")}</button>}
        />

        <div className="form-grid form-grid-4">
          <label className="field">
            <span className="field-label">{tr("桌数")}</span>
            <input
              className="input"
              type="number"
              min={1}
              max={30}
              value={settings.tables}
              onChange={(e) => updateSettings({ tables: Math.max(1, Number(e.target.value) || 1) })}
            />
          </label>
          <label className="field">
            <span className="field-label">{tr("每桌人数")}</span>
            <input
              className="input"
              type="number"
              min={2}
              max={12}
              value={settings.seatsPerTable}
              onChange={(e) => updateSettings({ seatsPerTable: Math.max(2, Number(e.target.value) || 2) })}
            />
          </label>
          <label className="field">
            <span className="field-label">{tr("轮换次数")}</span>
            <input
              className="input"
              type="number"
              min={1}
              max={6}
              value={settings.rounds}
              onChange={(e) => updateSettings({ rounds: Math.max(1, Number(e.target.value) || 1) })}
            />
          </label>
          <div className="field">
            <span className="field-label">{tr("容量")}</span>
            <div className="capacity">
              {participants.length} / {capacity} {tr("人")}
            </div>
          </div>
        </div>

        {overflow > 0 ? (
          <div className="notice notice-warn">
            {tv('还有 {n} 人会没有座位，请增加桌数或每桌人数。', { n: overflow })}
          </div>
        ) : null}
      </Card>

      {plans.length === 0 ? (
        <Card className="pad">
          <Empty text={tr("点右上角「生成方案」，会按上面的规模排好每一轮。")} />
        </Card>
      ) : (
        <div className="stack">
          <div className="notice">
            {tv('已生成 · {at} · 行业多样性指数 {d}%（越高越不容易「一桌全是同行」）', { at: genAt, d: diversity })}
          </div>
          {plans.map((plan) => (
            <Card className="pad" key={plan.round}>
              <SectionHead
                title={tv('第 {n} 轮', { n: plan.round })}
                desc={tv('共 {n} 桌', { n: plan.tables.filter((t) => t.members.length > 0).length })}
              />
              <div className="table-grid">
                {plan.tables
                  .filter((t) => t.members.length > 0)
                  .map((t) => (
                    <div className="table-card" key={t.table}>
                      <div className="table-head">
                        <b>{tv('{n} 号桌', { n: t.table })}</b>
                        <span className="muted">{tv('{n} 人', { n: t.members.length })}</span>
                      </div>
                      <ul className="table-members">
                        {t.members.map((m) => (
                          <li key={m.id}>
                            <span className="mini-avatar">{m.name.slice(0, 1)}</span>
                            <span className="mini-name">{m.name}</span>
                            <span className="mini-industry">{m.industry.split('/')[0]}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
