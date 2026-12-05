import { useMemo, useRef, useState } from 'react'
import { tr, useI18n } from '../i18n'
import {
  clearDemo, confirmParticipant, deleteParticipant, importState,
  rejectParticipant, resetToDemo, setSponsorStatus, updateEventRecap,
  updateSettings, useApp,
} from '../app/store'
import { SPONSOR_STATUSES, SPONSOR_STATUS_LABEL, sponsorBand, type SponsorStatus } from '../domain/config'
import { addSponsor, importRoster, setPersonWechat } from '../app/store'
import { parseRoster, type RosterEntry } from '../domain/roster'
import { isOrganizer, useRole } from '../app/roles'
import { download, participantsToCSV, suggestionsToCSV, todayStamp } from '../data/csv'
import { Card, Field, SectionHead } from '../ui'

export default function Admin() {
  const { tv, lang } = useI18n()
  const state = useApp()
  const { settings, participants, needs, suggestions } = state
  const { feedback, sponsors, notifications } = state
  const role = useRole()
  const pending = participants.filter((p) => p.status === 'pending')
  const isManager = isOrganizer(role)
  const pastEvents = state.events.filter((e) => e.status === 'past')
  const [recapId, setRecapId] = useState(pastEvents[0]?.id ?? '')
  const recapEvent = pastEvents.find((e) => e.id === recapId)
  const [recapDraft, setRecapDraft] = useState({
    text: recapEvent?.recap?.text ?? '',
    netdiskUrl: recapEvent?.recap?.netdiskUrl ?? '',
    netdiskCode: recapEvent?.recap?.netdiskCode ?? '',
  })
  const [savedHint, setSavedHint] = useState('')
  const [inviteCopied, setInviteCopied] = useState(false)
  const [manual, setManual] = useState({ company: '', amount: '', logoUrl: '', contact: '' })
  const [rosterText, setRosterText] = useState('')
  const [rosterPreview, setRosterPreview] = useState<readonly RosterEntry[]>([])
  const [rosterBusy, setRosterBusy] = useState(false)
  const [rosterResult, setRosterResult] = useState('')
  const [wechatDraft, setWechatDraft] = useState<Record<string, string>>({})
  const [wechatError, setWechatError] = useState<Record<string, string>>({})
  const missingWechat = useMemo(
    () => state.people.filter((person) => !person.wechat.trim()),
    [state.people],
  )
  const avg = (values: number[]) =>
    values.length === 0 ? '—' : (values.reduce((a, b) => a + b, 0) / values.length).toFixed(1)
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')

  const exportCSV = () => {
    download('leuven-alumni-' + todayStamp() + '.csv', participantsToCSV(participants), 'text/csv')
  }
  const exportSuggestions = () => {
    download('leuven-suggestions-' + todayStamp() + '.csv', suggestionsToCSV(suggestions), 'text/csv')
  }
  const exportJSON = () => {
    download('leuven-alumni-' + todayStamp() + '.json', JSON.stringify(state, null, 2), 'application/json')
  }
  const onImport = (file: File) => {
    const reader = new FileReader()
    reader.onload = () => {
      const res = importState(String(reader.result))
      setMsg(res.message)
    }
    reader.readAsText(file)
  }

  return (
    <div className="stack">
      <Card className="pad">
        <SectionHead title={tr("活动设置")} desc={tr("改完即时生效，头部与各页面同步更新。")} />
        <div className="form-grid">
          <Field label={tr("活动名称")}>
            <input className="input" value={settings.eventName} onChange={(e) => updateSettings({ eventName: e.target.value })} />
          </Field>
          <Field label={tr("活动名称（English）")} hint={tr("英文模式下显示；留空则用中文")}>
            <input className="input" value={state.settings.eventNameEn ?? ''} onChange={(e) => updateSettings({ eventNameEn: e.target.value })} />
          </Field>
          <Field label={tr("地点（English）")} hint={tr("英文模式下显示")}>
            <input className="input" value={state.settings.venueEn ?? ''} onChange={(e) => updateSettings({ venueEn: e.target.value })} />
          </Field>
          <Field label={tr("日期")}>
            <input className="input" type="date" value={settings.eventDate} onChange={(e) => updateSettings({ eventDate: e.target.value })} />
          </Field>
          <Field label={tr("地点")}>
            <input className="input" value={settings.venue} onChange={(e) => updateSettings({ venue: e.target.value })} />
          </Field>
        </div>
      </Card>

      <Card className="pad">
        <SectionHead title={tr("数据")} desc={`${participants.length} 位校友 · ${needs.length} 条需求 · ${suggestions.length} 条建议 · 全部只存在这台电脑上`} />
        <div className="btn-row">
          <button className="btn btn-primary" onClick={exportCSV}>{tr("导出 CSV（Excel 可直接打开）")}</button>
          <button className="btn btn-ghost" onClick={exportSuggestions}>{tr("导出建议 CSV")}</button>
          <button className="btn btn-ghost" onClick={exportJSON}>{tr("导出 JSON 备份")}</button>
          <button className="btn btn-ghost" onClick={() => fileRef.current?.click()}>{tr("导入 JSON 备份")}</button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) onImport(f)
              e.target.value = ''
            }}
          />
        </div>
        {msg ? <div className="notice">{msg}</div> : null}
      </Card>

      <Card className="pad">
        <SectionHead
          title={tr("批量导入校友")}
          desc={tr("把微信群成员备注整段粘进来，导入到校友名录。之后他们报名时能搜到自己，资料自动带出。")}
        />
        <textarea
          className="input textarea"
          rows={4}
          data-testid="roster-text"
          value={rosterText}
          onChange={(e) => setRosterText(e.target.value)}
          placeholder={tr('每行一个人，例如：\n张伟 2012 半导体 华虹\n李雷-2015-生物医药-某某资本\n12级 韩梅梅 微电子')}
        />
        <div className="btn-row" style={{ marginTop: 10 }}>
          <button
            className="btn btn-sm btn-ghost"
            data-testid="roster-parse"
            onClick={() => {
              setRosterResult('')
              setRosterPreview(parseRoster(rosterText))
            }}
          >{tr("解析")}</button>
          <button
            className="btn btn-sm btn-primary"
            data-testid="roster-import"
            disabled={rosterPreview.length === 0 || rosterBusy}
            onClick={async () => {
              setRosterBusy(true)
              const result = importRoster(rosterPreview)
              setRosterBusy(false)
              setRosterResult(
                `新增 ${result.created} 人${result.updated ? `，更新 ${result.updated} 人` : ''}`,
              )
              setRosterPreview([])
              setRosterText('')
            }}
          >
            {rosterBusy ? tr('导入中…') : `${tr('导入名录')} ${rosterPreview.length}`}
          </button>
          {rosterResult ? <span className="muted small">{rosterResult}</span> : null}
        </div>

        {rosterPreview.length > 0 ? (
          <div className="table-wrap" style={{ marginTop: 12 }}>
            <table className="table">
              <thead>
                <tr><th>{tr("姓名")}</th><th>{tr("微信号")}</th><th>{tr("届别")}</th><th>{tr("行业")}</th><th>{tr("公司")}</th><th>{tr("原始行")}</th></tr>
              </thead>
              <tbody>
                {rosterPreview.map((entry, index) => (
                  <tr key={`${entry.name}-${index}`}>
                    <td>{entry.name}</td>
                    <td className="mono">{entry.wechat || '—'}</td>
                    <td className="mono">{entry.cohort || '—'}</td>
                    <td>{entry.industry}</td>
                    <td>{entry.company || '—'}</td>
                    <td className="muted small">{entry.raw}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </Card>

      <Card className="pad">
        <SectionHead
          title={tr("名录健康度")}
          desc={tr("没有微信号的人，同名同届时会撞成一个人。补上就不用担心了。")}
          action={
            <span className="muted small">
              {tv('共 {a} 人 · 缺微信号 {b} 人', { a: state.people.length, b: missingWechat.length })}
            </span>
          }
        />
        {state.people.length === 0 ? (
          <div className="empty">{tr("名录还是空的。先用上面的「批量导入校友」导入微信群备注。")}</div>
        ) : missingWechat.length === 0 ? (
          <div className="notice">{tr("全部都有微信号了 👍 同名同届也不会再撞。")}</div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>{tr("姓名")}</th><th>{tr("届别")}</th><th>{tr("公司")}</th><th>{tr("微信号")}</th><th /></tr>
              </thead>
              <tbody>
                {missingWechat.slice(0, 40).map((person) => (
                  <tr key={person.id}>
                    <td>{person.name}</td>
                    <td className="mono">{person.cohort || '—'}</td>
                    <td>{person.company || '—'}</td>
                    <td>
                      <input
                        className="input input-sm"
                        placeholder={tr("填微信号")}
                        value={wechatDraft[person.id] ?? ''}
                        onChange={(e) => setWechatDraft({ ...wechatDraft, [person.id]: e.target.value })}
                      />
                      {wechatError[person.id] ? (
                        <div className="muted small" style={{ color: '#b3261e' }}>{wechatError[person.id]}</div>
                      ) : null}
                    </td>
                    <td>
                      <button
                        className="btn btn-sm btn-ok"
                        disabled={!(wechatDraft[person.id] ?? '').trim()}
                        onClick={() => {
                          const result = setPersonWechat(person.id, wechatDraft[person.id] ?? '')
                          if (!result.ok) {
                            setWechatError({ ...wechatError, [person.id]: result.error ?? tr('保存失败') })
                            return
                          }
                          setWechatError({ ...wechatError, [person.id]: '' })
                          setWechatDraft({ ...wechatDraft, [person.id]: '' })
                        }}
                      >{tr("保存")}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {missingWechat.length > 40 ? (
              <p className="muted small" style={{ marginTop: 8 }}>
                {tv('还有 {n} 人没显示，补完这批再刷新即可。', { n: missingWechat.length - 40 })}
              </p>
            ) : null}
          </div>
        )}
      </Card>

      <Card className="pad">
        <SectionHead title={tr("校友名单")} desc={tr("删除不可恢复，建议先导出备份。")} />
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>{tr("编号")}</th>
                <th>{tr("姓名")}</th>
                <th>{tr("届别")}</th>
                <th>{tr("行业")}</th>
                <th>{tr("需求")}</th>
                <th>{tr("签到")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {participants.map((p) => (
                <tr key={p.id}>
                  <td className="mono">{p.code}</td>
                  <td>{p.name}</td>
                  <td>{p.cohort}</td>
                  <td>{p.industry}</td>
                  <td>{p.needTypes.join('/') || '—'}</td>
                  <td>{p.checkedInAt ? '✓' : '—'}</td>
                  <td>
                    <button className="btn btn-sm btn-danger" onClick={() => {
                      if (window.confirm(tr('确定删除') + ' ' + p.name + '?')) deleteParticipant(p.id)
                    }}>{tr("删除")}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {isManager && pastEvents.length > 0 ? (
        <Card className="pad">
          <SectionHead
            title={tr("活动回顾管理")}
            desc={tr("活动结束后在这里写回顾、贴百度网盘链接与提取码，校友在「活动」页就能看到。")}
            action={<span className="muted">{tr("仅会长 / 管理者可见")}</span>}
          />
          <div className="form-grid">
            <Field label={tr("选择往届活动")}>
              <select
                className="input"
                data-testid="recap-event"
                value={recapId}
                onChange={(e) => {
                  const next = pastEvents.find((item) => item.id === e.target.value)
                  setRecapId(e.target.value)
                  setRecapDraft({
                    text: next?.recap?.text ?? '',
                    netdiskUrl: next?.recap?.netdiskUrl ?? '',
                    netdiskCode: next?.recap?.netdiskCode ?? '',
                  })
                }}
              >
                {pastEvents.map((item) => (
                  <option key={item.id} value={item.id}>
                    {lang === 'en' && item.titleEn ? item.titleEn : item.title}（{item.date}）
                  </option>
                ))}
              </select>
            </Field>
            <Field label={tr("百度网盘链接")}>
              <input
                className="input"
                data-testid="recap-url"
                value={recapDraft.netdiskUrl}
                onChange={(e) => setRecapDraft({ ...recapDraft, netdiskUrl: e.target.value })}
                placeholder="https://pan.baidu.com/s/..."
              />
            </Field>
            <Field label={tr("提取码")}>
              <input
                className="input"
                value={recapDraft.netdiskCode}
                onChange={(e) => setRecapDraft({ ...recapDraft, netdiskCode: e.target.value })}
                placeholder={tr("例如 kul26")}
              />
            </Field>
          </div>
          <Field label={tr("回顾正文")}>
            <textarea
              className="input textarea"
              data-testid="recap-text"
              rows={4}
              value={recapDraft.text}
              onChange={(e) => setRecapDraft({ ...recapDraft, text: e.target.value })}
            />
          </Field>
          <div className="btn-row">
            <button
              className="btn btn-primary"
              data-testid="recap-save"
              onClick={() => {
                updateEventRecap(recapId, recapDraft)
                setSavedHint(tr('已保存，校友端立即可见'))
                setTimeout(() => setSavedHint(''), 3000)
              }}
            >{tr("保存回顾")}</button>
            {savedHint ? <span className="muted small">{savedHint}</span> : null}
          </div>
        </Card>
      ) : null}

      {isManager && pending.length > 0 ? (
        <Card className="pad">
          <SectionHead
            title={tr("待确认报名")}
            desc={tr("确认后才会进入名帖墙、换桌与匹配。拒绝的记录会保留，便于回溯。")}
            action={<span className="tag tag-amber">{tv('{n} 人待处理', { n: pending.length })}</span>}
          />
          <div className="list">
            {pending.map((person) => (
              <div className="list-row" key={person.id}>
                <span className="code-chip">{person.code}</span>
                <div className="row-main">
                  <div className="row-title">{tv('{name} · {cohort} 届', { name: person.name, cohort: person.cohort })}</div>
                  <div className="row-sub">{person.title || '—'} @ {person.company || '—'} · {person.industry}</div>
                </div>
                <button className="btn btn-sm btn-primary" data-testid="admin-confirm" onClick={() => confirmParticipant(person.id)}>{tr("确认")}</button>
                <button className="btn btn-sm btn-danger" onClick={() => rejectParticipant(person.id)}>{tr("拒绝")}</button>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      {isManager ? (
        <Card className="pad">
          <SectionHead
            title={tr("活动反馈汇总")}
            desc={tr("目标达成、破冰、交友圈三个维度，是明年改进的优先级依据。")}
            action={
              <button
                className="btn btn-sm btn-ghost"
                data-testid="copy-invite"
                onClick={async () => {
                  const text = `感谢参加本届校友会活动！花 1 分钟填个反馈，帮我们把下一次办得更好：${window.location.origin}${window.location.pathname}`
                  try {
                    await navigator.clipboard.writeText(text)
                    setInviteCopied(true)
                    setTimeout(() => setInviteCopied(false), 1600)
                  } catch {
                    window.prompt(tr('手动复制：'), text)
                  }
                }}
              >
                {inviteCopied ? tr('已复制 ✓') : tr('复制反馈邀请语')}
              </button>
            }
          />
          {feedback.length === 0 ? (
            <div className="empty">{tr("还没有反馈。活动结束后可在「活动 → 回顾 → 填写反馈」收集。")}</div>
          ) : (
            <>
              <div className="grid grid-4" style={{ marginBottom: 16 }}>
                <div className="stat"><div className="stat-value">{avg(feedback.map((f) => f.goalScore))}</div><div className="stat-label">{tr("目标达成 / 5")}</div></div>
                <div className="stat"><div className="stat-value">{avg(feedback.map((f) => f.icebreakScore))}</div><div className="stat-label">{tr("破冰感 / 5")}</div></div>
                <div className="stat"><div className="stat-value">{avg(feedback.map((f) => f.circleScore))}</div><div className="stat-label">{tr("交友圈 / 5")}</div></div>
                <div className="stat"><div className="stat-value">{feedback.filter((f) => f.businessDeal !== 'no').length}</div><div className="stat-label">{tr("有商机线索")}</div></div>
              </div>
              <div className="list">
                {feedback.slice(0, 5).map((item) => (
                  <div className="list-row" key={item.id}>
                    <span className="dot dot-ok" />
                    <div className="row-main">
                      <div className="row-title">
                        {tv('目标 {g}/5 · 破冰 {i}/5 · 交友 {c}/5 · ', {
                          g: item.goalScore,
                          i: item.icebreakScore,
                          c: item.circleScore,
                        })}
                        {item.businessDeal === 'yes' ? tr('已促成合作') : item.businessDeal === 'maybe' ? tr('有苗头') : tr('暂无合作')}
                      </div>
                      {item.canHelp ? <div className="row-sub">{tv('可被帮助的方式：{t}', { t: item.canHelp })}</div> : null}
                      {item.suggestion ? <div className="row-sub">{tv('建议：{t}', { t: item.suggestion })}</div> : null}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>
      ) : null}

      {isManager ? (
        <Card className="pad">
          <SectionHead
            title={tr("赞助跟进")}
            desc={tr("从「待联系」到「已打款」，每一步都有人负责、有记录。")}
            action={
              <span className="muted">
                {tv('{n} 条 · 意向合计 ¥{a} · 已打款 ¥{b}', {
                  n: sponsors.length,
                  a: sponsors.reduce((sum, item) => sum + (item.amount ?? 0), 0).toLocaleString('zh-CN'),
                  b: sponsors.filter((i) => i.status === 'paid').reduce((sum, item) => sum + (item.amount ?? 0), 0).toLocaleString('zh-CN'),
                })}
              </span>
            }
          />

          <div className="grid grid-4" style={{ marginBottom: 16 }}>
            {SPONSOR_STATUSES.map((status) => {
              const count = sponsors.filter((item) => (item.status ?? 'new') === status).length
              const amount = sponsors
                .filter((item) => (item.status ?? 'new') === status)
                .reduce((sum, item) => sum + (item.amount ?? 0), 0)
              return (
                <div className="stat" key={status}>
                  <div className="stat-value">{count}</div>
                  <div className="stat-label">{tr(SPONSOR_STATUS_LABEL[status])}</div>
                  <div className="stat-hint">¥{amount.toLocaleString('zh-CN')}</div>
                </div>
              )
            })}
          </div>

          <div className="manual-sponsor">
            <div className="field-label">{tr("手动添加（企业微信里谈定的，不用等对方填表）")}</div>
            <div className="manual-row">
              <input
                className="input"
                data-testid="manual-sponsor-company"
                placeholder={tr("公司名称")}
                value={manual.company}
                onChange={(e) => setManual({ ...manual, company: e.target.value })}
              />
              <input
                className="input"
                inputMode="numeric"
                placeholder={tr("金额 ¥")}
                value={manual.amount}
                onChange={(e) => setManual({ ...manual, amount: e.target.value.replace(/[^0-9]/g, '') })}
              />
              <input
                className="input"
                data-testid="manual-sponsor-contact"
                placeholder={tr("联系人（微信 / 邮箱，必填）")}
                value={manual.contact}
                onChange={(e) => setManual({ ...manual, contact: e.target.value })}
              />
              <input
                className="input"
                placeholder={tr("Logo 图片地址（可选）")}
                value={manual.logoUrl}
                onChange={(e) => setManual({ ...manual, logoUrl: e.target.value })}
              />
              <button
                className="btn btn-sm btn-primary"
                data-testid="manual-sponsor-add"
                disabled={!manual.company.trim() || Number(manual.amount) <= 0 || !manual.contact.trim()}
                onClick={() => {
                  const amount = Number(manual.amount)
                  addSponsor({
                    company: manual.company.trim(),
                    contact: manual.contact.trim(),
                    message: tr('后台手动录入'),
                    amount,
                    tier: sponsorBand(amount).name,
                    logoUrl: manual.logoUrl.trim(),
                    status: 'confirmed',
                  })
                  setManual({ company: '', amount: '', logoUrl: '', contact: '' })
                }}
              >{tr("添加（直接已确认）")}</button>
            </div>
          </div>

          {sponsors.length === 0 ? (
            <div className="empty">{tr("还没有赞助意向。活动页右上角有「我要赞助」入口。")}</div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>{tr("公司")}</th><th>{tr("金额")}</th><th>{tr("档位")}</th><th>{tr("联系人")}</th><th>{tr("状态")}</th><th>{tr("跟进备注")}</th></tr>
                </thead>
                <tbody>
                  {sponsors.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <span className="sponsor-cell">
                          {item.logoUrl ? (
                            <img className="sponsor-thumb" src={item.logoUrl} alt="" loading="lazy" />
                          ) : (
                            <span className="sponsor-thumb sponsor-thumb-empty">{tr("无图")}</span>
                          )}
                          {item.company}
                        </span>
                      </td>
                      <td className="ledger-in">¥{(item.amount ?? 0).toLocaleString('zh-CN')}</td>
                      <td>{item.contact || <span className="muted">{tr("未填")}</span>}</td>
                      <td><span className="tag tag-gray">{item.tier}</span></td>
                      <td className="mono">{item.contact || '—'}</td>
                      <td>
                        <select
                          className="input input-sm"
                          data-testid={'sponsor-status-' + item.id}
                          value={item.status ?? 'new'}
                          onChange={(e) => setSponsorStatus(item.id, e.target.value as SponsorStatus)}
                        >
                          {SPONSOR_STATUSES.map((status) => (
                            <option key={status} value={status}>{tr(SPONSOR_STATUS_LABEL[status])}</option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <input
                          className="input input-sm"
                          defaultValue={item.followUpNote}
                          placeholder={tr("例：已发权益说明，等财务打款")}
                          onBlur={(e) => {
                            if (e.target.value !== item.followUpNote) {
                              setSponsorStatus(item.id, (item.status ?? 'new') as SponsorStatus, e.target.value)
                            }
                          }}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="muted small" style={{ marginTop: 10 }}>
            {tr('「已打款」后，请到「记账」页补一笔收入，意向与实际到账分开记。')}
          </p>
        </Card>
      ) : null}

      <Card className="pad">
        <SectionHead
          title={tr("通知日志")}
          desc={tr("报名、赞助、反馈都会在这里留痕。接了企业微信 webhook 就会同时推到群里。")}
          action={<span className="muted">{notifications.length} {tr('条')}</span>}
        />
        {notifications.length === 0 ? (
          <div className="empty">{tr("还没有通知。提交一次报名就会看到。")}</div>
        ) : (
          <div className="list">
            {notifications.slice(0, 8).map((item) => (
              <div className="list-row" key={item.id}>
                <span className={'dot ' + (item.ok ? 'dot-ok' : 'dot-warn')} />
                <div className="row-main">
                  <div className="row-title">{item.title}</div>
                  <div className="row-sub">{item.body}</div>
                </div>
                <span className="tag tag-gray">{item.channel}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {isManager ? (
      <Card className="pad danger-zone">
        <SectionHead title={tr("危险区")} desc={tr("只影响本场活动的报名/需求/建议/赞助；校友名录会保留。操作前建议先导出备份。")} />
        <div className="btn-row">
          <button className="btn btn-ghost" onClick={resetToDemo}>
            {tr('恢复演示数据')}
          </button>
          <button
            className="btn btn-danger"
            onClick={() => {
              if (window.confirm(tr('清空本场活动的报名、需求、建议与赞助？校友名录会保留，此操作不可撤销。'))) {
                clearDemo()
                setMsg(tr('已清空，现在是干净的活动数据。'))
              }
            }}
          >
            {tr('清空演示数据（正式启用前点这里）')}
          </button>
        </div>
      </Card>
      ) : null}
    </div>
  )
}
