/**
 * 电子名片：报名时填的信息自动组成一张卡。
 * 三个尺寸共用同一个组件，改样式不会漏。
 */
import { INTEREST_DIMENSIONS, STARTUP_STAGES } from '../domain/config'
import { tr } from '../i18n'
import type { Participant } from '../domain/models'
import { personaLabel } from '../domain/matching'

export default function CardFace({ person, large = false }: { person: Participant; large?: boolean }) {
  const isStartup = STARTUP_STAGES.includes(person.companyStage)
  return (
    <div className={'ecard' + (large ? ' ecard-lg' : '')}>
      <div className="ecard-head">
        <span className="ecard-brand">{tr("KUL · 校友名片")}</span>
        <span className="ecard-code">{person.code}</span>
      </div>

      <div className="ecard-name">{person.name}</div>
      <div className="ecard-role">
        {person.title ? (
          <>
            {person.title}
            {person.company ? <span className="ecard-org"> @ {person.company}</span> : null}
          </>
        ) : (
          <span className="ecard-org">{person.company || personaLabel(person)}</span>
        )}
      </div>
      <div className="ecard-sub">
        {person.cohort} {tr('届')} · {tr(person.program) || '—'} · {tr(person.city)}
      </div>

      <div className="tag-row">
        <span className="tag tag-blue">{tr(person.industry)}</span>
        <span className="tag tag-gray">{tr(person.companyStage)}</span>
        {isStartup ? <span className="tag tag-violet">{tr("新创")}</span> : null}
        {person.isFounder ? <span className="tag tag-rose">{tr("创始人")}</span> : null}
        {person.hasStartupIdea ? <span className="tag tag-amber">{tr("有创业想法")}</span> : null}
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
              <span className="ecard-interest-label">{tr(dimension.short)}</span>
              <span className="ecard-interest-tags">
                {tags.map((tag) => (
                  <span className={'tag tag-' + dimension.tone} key={tag}>
                    {tr(tag)}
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
              <b>{tr("在找")}</b> {person.needText}
            </div>
          ) : null}
          {person.contrib.types.length > 0 ? (
            <div>
              <b>{tr('可提供')}</b> {person.contrib.types.map((t) => tr(t)).join(' / ')}
              {person.contrib.form ? ` (${tr(person.contrib.form)})` : ''}
            </div>
          ) : null}
        </div>
      )}
    </div>
  )
}
