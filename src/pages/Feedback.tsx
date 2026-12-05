import { useMemo, useState } from 'react'
import { tr } from '../i18n'
import {
  addSuggestion,
  deleteSuggestion,
  replySuggestion,
  setSuggestionStatus,
  useApp,
  voteSuggestion,
} from '../app/store'
import { SUGGEST_CATS, SUGGEST_STATUS, STATUS_COLOR } from '../domain/config'
import type { SuggestCat, SuggestStatus } from '../domain/models'
import { Card, Empty, Field, SectionHead, Stat } from '../ui'

const VOTED_KEY = 'leuven-alumni-voted'

function loadVoted(): string[] {
  try {
    return JSON.parse(localStorage.getItem(VOTED_KEY) ?? '[]') as string[]
  } catch {
    return []
  }
}

export default function Feedback() {
  const { suggestions } = useApp()
  const [cat, setCat] = useState<SuggestCat>('现场形式')
  const [text, setText] = useState('')
  const [author, setAuthor] = useState('')
  const [anonymous, setAnonymous] = useState(false)
  const [msg, setMsg] = useState('')

  const [filterCat, setFilterCat] = useState('全部')
  const [filterStatus, setFilterStatus] = useState('全部')
  const [voted, setVoted] = useState<string[]>(loadVoted)
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')

  const submit = () => {
    if (!text.trim()) {
      setMsg('写点什么再提交吧')
      return
    }
    addSuggestion({ cat, text, author, anonymous })
    setText('')
    setMsg(tr('已提交。组织者会在下一次复盘时逐条回复。'))
    setTimeout(() => setMsg(''), 4000)
  }

  const vote = (id: string) => {
    if (voted.includes(id)) return
    voteSuggestion(id)
    const next = [...voted, id]
    setVoted(next)
    localStorage.setItem(VOTED_KEY, JSON.stringify(next))
  }

  const list = useMemo(
    () =>
      [...suggestions]
        .filter((s) => (filterCat === '全部' ? true : s.cat === filterCat))
        .filter((s) => (filterStatus === '全部' ? true : s.status === filterStatus))
        .sort((a, b) => b.votes - a.votes),
    [suggestions, filterCat, filterStatus],
  )

  const replied = suggestions.filter((s) => s.reply).length
  const adopted = suggestions.filter((s) => s.status === '已采纳').length
  const pending = suggestions.filter((s) => !s.reply).length

  return (
    <div className="stack">
      <div className="grid grid-3">
        <Stat label={tr("收到建议")} value={suggestions.length} hint={tr("每条都会被记录，不会消失在群聊里")} />
        <Stat label={tr("已回复")} value={replied} hint={tr("回复比采纳更重要")} />
        <Stat label={tr("待回复")} value={pending} hint={pending > 0 ? tr('这是组织者的欠账') : tr('全部处理完了')} />
      </div>

      <Card className="pad">
        <SectionHead
          title={tr("给组织团队提建议")}
          desc={tr("这里不是群聊。每条建议会被计数、分类、回复，而不是变成一场辩论。")}
        />

        <Field label={tr("这条建议属于")} required>
          <div className="chip-row">
            {SUGGEST_CATS.map((c) => (
              <button
                key={tr(c)}
                type="button"
                className={'chip' + (cat === c ? ' chip-on' : '')}
                onClick={() => setCat(c as SuggestCat)}
              >
                {tr(c)}
              </button>
            ))}
          </div>
        </Field>

        <Field label={tr("具体建议")} required hint={tr("说清楚「下次怎么改」，比「这次不好」有用一百倍")}>
          <textarea
            className="input textarea"
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={tr("例：开场把长汇报砍掉，改成每人 3 分钟的闪电分享，只讲我在做什么、我需要什么。")}
          />
        </Field>

        <div className="form-grid">
          <Field label={tr('署名')} hint={anonymous ? tr('已选择匿名，这里不用填') : tr('留空也可以，默认显示「未署名」')}>
            <input
              className="input"
              value={anonymous ? '' : author}
              disabled={anonymous}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder={tr("例如：张靖 08 材料")}
            />
          </Field>
          <div className="field">
            <span className="field-label">{tr("匿名提交")}</span>
            <label className="check-row">
              <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />{tr("不显示我的名字（组织者仍会看到内容）")}</label>
          </div>
        </div>

        {msg ? <div className="notice">{msg}</div> : null}

        <div className="btn-row">
          <button className="btn btn-primary" onClick={submit}>{tr("提交建议")}</button>
        </div>
      </Card>

      <Card className="pad">
        <SectionHead
          title={tr("所有建议")}
          desc={tr('按赞同数排序。「我也这么觉得」让一个人的抱怨变成一群人的需求。')}
          action={<span className="muted">{list.length} / {suggestions.length} {tr("条")}</span>}
        />

        <div className="filter-bar filter-bar-2">
          <select className="input" value={filterCat} onChange={(e) => setFilterCat(e.target.value)}>
            <option value="全部">{tr("全部分类")}</option>
            {SUGGEST_CATS.map((c) => (
              <option key={c} value={c}>{tr(c)}</option>
            ))}
          </select>
          <select className="input" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="全部">{tr("全部状态")}</option>
            {SUGGEST_STATUS.map((s) => (
              <option key={s} value={s}>{tr(s)}</option>
            ))}
          </select>
        </div>

        {list.length === 0 ? (
          <Empty text={tr("还没有建议。第一条往往是最难写的那个。")} />
        ) : (
          <div className="list">
            {list.map((s) => {
              const hasVoted = voted.includes(s.id)
              return (
                <div className="list-row suggest-row" key={s.id}>
                  <button
                    className={'vote-btn' + (hasVoted ? ' on' : '')}
                    onClick={() => vote(s.id)}
                    disabled={hasVoted}
                    title={hasVoted ? tr('你已经赞同过了') : tr('我也这么觉得')}
                  >
                    <span className="vote-num">{s.votes}</span>
                    <span className="vote-label">{hasVoted ? tr('已赞同') : tr('我也这么觉得')}</span>
                  </button>

                  <div className="row-main">
                    <div className="tag-row" style={{ marginTop: 0 }}>
                      <span className="tag tag-blue">{tr(s.cat)}</span>
                      <span className={'tag tag-' + (STATUS_COLOR[s.status] ?? 'gray')}>{tr(s.status)}</span>
                    </div>
                    <div className="row-title" style={{ marginTop: 8, fontWeight: 500 }}>
                      {s.text}
                    </div>
                    <div className="row-sub">
                      {s.anonymous ? tr('匿名校友') : s.author || tr('未署名')} ·{' '}
                      {new Date(s.createdAt).toLocaleDateString('zh-CN')}
                    </div>

                    {s.reply ? (
                      <div className="reply-box">
                        <b>{tr("组织团队回复：")}</b>
                        {s.reply}
                      </div>
                    ) : (
                      <div className="row-hint">{tr("尚未回复 —— 待办")}</div>
                    )}

                    {editing === s.id ? (
                      <div className="reply-editor">
                        <textarea
                          className="input textarea"
                          rows={3}
                          value={draft}
                          onChange={(e) => setDraft(e.target.value)}
                          placeholder={tr("写一句具体的回复：会怎么改、什么时候、或者为什么不采纳。")}
                        />
                        <div className="btn-row" style={{ marginTop: 8 }}>
                          <button
                            className="btn btn-sm btn-primary"
                            onClick={() => {
                              replySuggestion(s.id, draft)
                              setEditing(null)
                              setDraft('')
                            }}
                          >
                            {tr('保存回复')}
                          </button>
                          <select
                            className="input input-sm"
                            value={s.status}
                            onChange={(e) => setSuggestionStatus(s.id, e.target.value as SuggestStatus)}
                          >
                            {SUGGEST_STATUS.map((x) => (
                              <option key={x} value={x}>{tr(x)}</option>
                            ))}
                          </select>
                          <button className="btn btn-sm btn-ghost" onClick={() => setEditing(null)}>{tr("取消")}</button>
                          <button
                            className="btn btn-sm btn-danger"
                            onClick={() => {
                              if (window.confirm(tr('删除这条建议？'))) deleteSuggestion(s.id)
                            }}
                          >{tr("删除")}</button>
                        </div>
                      </div>
                    ) : (
                      <div className="btn-row" style={{ marginTop: 8 }}>
                        <button
                          className="btn btn-sm btn-ghost"
                          onClick={() => {
                            setEditing(s.id)
                            setDraft(s.reply)
                          }}
                        >
                          {tr('组织者回复')}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Card>
    </div>
  )
}
