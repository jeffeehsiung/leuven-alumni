import { useMemo } from 'react'
import { tr } from '../i18n'
import { useApp } from '../app/store'
import { capacityInfo, confirmedParticipants, interestHeat, needPeers, needTypeStats } from '../app/selectors'
import { Card, SectionHead, Stat, Tag } from '../ui'

export default function Stats() {
  const snapshot = useApp()
  const { needs } = snapshot
  const people = useMemo(() => confirmedParticipants(snapshot.participants), [snapshot.participants])
  const capacity = useMemo(() => capacityInfo(snapshot), [snapshot])

  const needStats = useMemo(() => needTypeStats(snapshot.participants, needs), [snapshot.participants, needs])
  const peers = useMemo(() => needPeers(snapshot.participants), [snapshot.participants])
  const heat = useMemo(() => interestHeat(snapshot.participants), [snapshot.participants])

  const maxNeed = needStats[0]?.people ?? 1
  const founders = people.filter((person) => person.isFounder).length
  const ideaPeople = people.filter((person) => person.hasStartupIdea).length
  const contributing = people.filter((person) => person.contrib.types.length > 0).length

  const byDimension = useMemo(() => {
    const map = new Map<string, { dimension: string; rows: typeof heat }>()
    for (const row of heat) {
      const bucket = map.get(row.dimensionKey) ?? { dimension: row.dimension, rows: [] as typeof heat }
      bucket.rows = [...bucket.rows, row]
      map.set(row.dimensionKey, bucket)
    }
    return [...map.entries()].map(([key, value]) => ({ key, ...value }))
  }, [heat])

  return (
    <div className="stack">
      <Card className="pad">
        <SectionHead
          title={tr("数据看板")}
          desc={tr("需求、兴趣、行业的聚合统计。只有汇总数字和名字，不含任何联系方式。")}
          action={<span className="muted">{people.length} {tr("位已确认校友")}</span>}
        />

        <div className="grid grid-4">
          <Stat label={tr("已确认校友")} value={people.length} hint={tr('容量') + ' ' + capacity.capacity + ' · ' + capacity.remaining + ' ' + tr('剩余')} />
          <Stat label={tr("创始人")} value={founders} hint={tr("自己创业或初创公司")} />
          <Stat label={tr("有创业想法")} value={ideaPeople} hint={tr("可能正在找合伙人")} />
          <Stat label={tr("愿意提供资源")} value={contributing} hint={tr("填了贡献意愿")} />
        </div>
      </Card>

      <Card className="pad">
        <SectionHead title={tr("需求分布")} desc={tr("多少人、多少条、被响应了几条。")} />
        {needStats.length === 0 ? (
          <div className="empty">{tr("还没有需求数据。")}</div>
        ) : (
          <div className="bar-list">
            {needStats.map((row) => (
              <div className="bar-row" key={row.type}>
                <span className="bar-label">{tr(row.type)}</span>
                <span className="bar-track">
                  <span className="bar-fill" style={{ width: Math.round((row.people / maxNeed) * 100) + '%' }} />
                </span>
                <span className="bar-val">{row.people}</span>
                <span className="bar-meta">
                  {tr("需求墙")} {row.posts} {tr("条")} · {tr("已响应")} {row.helped}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="pad">
        <SectionHead title={tr("同需求的人")} desc={tr("同一个需求下都有谁 —— 你们可以直接互相通气。")} />
        {peers.length === 0 ? (
          <div className="empty">{tr("还没有人填写需求。")}</div>
        ) : (
          <div className="peer-groups">
            {peers.map((group) => (
              <div className="peer-group" key={group.type}>
                <div className="peer-head">
                  <span className="tag tag-blue">{tr(group.type)}</span>
                  <span className="muted small">{group.people.length} {tr("人")}</span>
                </div>
                <div className="tag-row">
                  {group.people.map((person) => (
                    <span className="peer-chip" key={person.id} title={person.industry}>
                      {person.name}
                      <em>{tr(person.industry).split('/')[0]}</em>
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="pad">
        <SectionHead title={tr("兴趣热度")} desc={tr("四个维度分开统计：有目的的和没目的的，别混在一起。")} />
        <div className="heat-grid">
          {byDimension.map((dimension) => {
            const top = dimension.rows.slice(0, 8)
            const max = top[0]?.count ?? 1
            return (
              <div className="heat-col" key={dimension.key}>
                <div className="heat-title">{tr(dimension.dimension)}</div>
                {top.length === 0 ? (
                  <div className="muted small">{tr("暂无")}</div>
                ) : (
                  top.map((row) => (
                    <div className="heat-row" key={row.tag}>
                      <span className="heat-tag">{tr(row.tag)}</span>
                      <span className="bar-track heat-track">
                        <span className="bar-fill" style={{ width: Math.round((row.count / max) * 100) + '%' }} />
                      </span>
                      <span className="heat-num">{row.count}</span>
                    </div>
                  ))
                )}
              </div>
            )
          })}
        </div>
      </Card>

      <Card className="pad">
        <SectionHead title={tr("谁愿意被帮助、也能帮别人")} desc={tr("从贡献意愿和反馈里长出来的校友能力地图。")} />
        <div className="tag-row">
          {people
            .filter((person) => person.contrib.types.length > 0)
            .map((person) => (
              <span className="peer-chip" key={person.id}>
                {person.name}
                <em>{person.contrib.types.join('、')}</em>
              </span>
            ))}
          {contributing === 0 ? <span className="muted small">{tr("还没有人填写贡献意愿。")}</span> : null}
        </div>
      </Card>

      <Card className="pad">
        <SectionHead title={tr("隐私说明")} desc={tr("这一页对所有角色开放，包括还没报名的观察者。")} />
        <p className="muted small">
          只展示姓名、行业和汇总数字。邮箱、微信、公司全名不会出现在这里；
          想看完整名片请到「名帖墙」或「电子名片」，那里也只会显示本人授权过的字段。
        </p>
        <div className="tag-row">
          <Tag color="gray">{tr("不含联系方式")}</Tag>
          <Tag color="gray">{tr("不含邮箱")}</Tag>
          <Tag color="gray">{tr("仅已确认校友计入")}</Tag>
        </div>
      </Card>
    </div>
  )
}
