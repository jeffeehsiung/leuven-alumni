import { useRef, useState } from 'react'
import { clearDemo, deleteParticipant, importState, resetToDemo, updateSettings, useApp } from '../app/store'
import { download, participantsToCSV, suggestionsToCSV, todayStamp } from '../data/csv'
import { Card, Field, SectionHead } from '../ui'

export default function Admin() {
  const state = useApp()
  const { settings, participants, needs, suggestions } = state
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
        <SectionHead title="活动设置" desc="改完即时生效，头部与各页面同步更新。" />
        <div className="form-grid">
          <Field label="活动名称">
            <input className="input" value={settings.eventName} onChange={(e) => updateSettings({ eventName: e.target.value })} />
          </Field>
          <Field label="日期">
            <input className="input" type="date" value={settings.eventDate} onChange={(e) => updateSettings({ eventDate: e.target.value })} />
          </Field>
          <Field label="地点">
            <input className="input" value={settings.venue} onChange={(e) => updateSettings({ venue: e.target.value })} />
          </Field>
        </div>
      </Card>

      <Card className="pad">
        <SectionHead title="数据" desc={`${participants.length} 位校友 · ${needs.length} 条需求 · ${suggestions.length} 条建议 · 全部只存在这台电脑上`} />
        <div className="btn-row">
          <button className="btn btn-primary" onClick={exportCSV}>
            导出 CSV（Excel 可直接打开）
          </button>
          <button className="btn btn-ghost" onClick={exportSuggestions}>
            导出建议 CSV
          </button>
          <button className="btn btn-ghost" onClick={exportJSON}>
            导出 JSON 备份
          </button>
          <button className="btn btn-ghost" onClick={() => fileRef.current?.click()}>
            导入 JSON 备份
          </button>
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
        <SectionHead title="校友名单" desc="删除不可恢复，建议先导出备份。" />
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>编号</th>
                <th>姓名</th>
                <th>届别</th>
                <th>行业</th>
                <th>需求</th>
                <th>签到</th>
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
                      if (window.confirm('确定删除 ' + p.name + '？')) deleteParticipant(p.id)
                    }}>
                      删除
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="pad danger-zone">
        <SectionHead title="危险区" desc="这两个按钮会影响全部数据，操作前先导出备份。" />
        <div className="btn-row">
          <button className="btn btn-ghost" onClick={resetToDemo}>
            恢复演示数据
          </button>
          <button
            className="btn btn-danger"
            onClick={() => {
              if (window.confirm('清空全部报名与需求数据？此操作不可撤销。')) {
                clearDemo()
                setMsg('已清空，现在是干净的活动数据。')
              }
            }}
          >
            清空演示数据（正式启用前点这里）
          </button>
        </div>
      </Card>
    </div>
  )
}
