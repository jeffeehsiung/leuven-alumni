import { useMemo, useState } from 'react'
import { tr } from '../i18n'
import { addLedgerEntry, removeLedgerEntry, useApp } from '../app/store'
import { ledgerSummary } from '../app/selectors'
import { LEDGER_CATEGORIES, type LedgerCategory } from '../domain/config'
import { download, todayStamp } from '../data/csv'
import { Card, SectionHead, Stat } from '../ui'

const money = (value: number) =>
  (value < 0 ? '-¥' : '¥') + Math.abs(value).toLocaleString('zh-CN', { maximumFractionDigits: 0 })

export default function Ledger() {
  const { ledger } = useApp()
  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    category: tr('餐饮') as LedgerCategory,
    direction: 'expense' as 'income' | 'expense',
    amount: '',
    note: '',
    createdBy: '',
  })

  const summary = useMemo(() => ledgerSummary(ledger), [ledger])

  const submit = () => {
    const amount = Number(form.amount)
    if (!Number.isFinite(amount) || amount <= 0) return
    addLedgerEntry({
      date: form.date,
      category: form.category,
      direction: form.direction,
      amount,
      note: form.note.trim(),
      createdBy: form.createdBy.trim() || '未署名',
    })
    setForm({ ...form, amount: '', note: '' })
  }

  const exportCsv = () => {
    const header = '日期,类型,分类,金额,备注,记录人'
    const rows = ledger.map((entry) =>
      [entry.date, entry.direction === 'income' ? tr('收入') : tr('支出'), entry.category, entry.amount, entry.note, entry.createdBy]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(','),
    )
    download(`leuven-ledger-${todayStamp()}.csv`, '\uFEFF' + [header, ...rows].join('\r\n'), 'text/csv')
  }

  return (
    <div className="stack">
      <div className="grid grid-3">
        <Stat label={tr("总收入")} value={money(summary.income)} hint={tr("赞助 + 票务")} />
        <Stat label={tr("总支出")} value={money(summary.expense)} hint={tr("餐饮、场地、物料…")} />
        <Stat label={tr("结余")} value={money(summary.balance)} hint={summary.balance >= 0 ? tr('可结转到下一届') : tr('需要补缺口')} />
      </div>

      <Card className="pad">
        <SectionHead
          title={tr("记一笔")}
          desc={tr("每一笔都有人、有日期、有分类。财务看这张表，会长看结余。")}
          action={<button className="btn btn-sm btn-ghost" onClick={exportCsv}>{tr("导出 CSV")}</button>}
        />
        <div className="form-grid form-grid-4">
          <label className="field">
            <span className="field-label">{tr("日期")}</span>
            <input className="input" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </label>
          <label className="field">
            <span className="field-label">{tr("类型")}</span>
            <select className="input" value={form.direction} onChange={(e) => setForm({ ...form, direction: e.target.value as 'income' | 'expense' })}>
              <option value="expense">{tr("支出")}</option>
              <option value="income">{tr("收入")}</option>
            </select>
          </label>
          <label className="field">
            <span className="field-label">{tr("分类")}</span>
            <select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as LedgerCategory })}>
              {LEDGER_CATEGORIES.map((category) => (
                <option key={category} value={category}>{tr(category)}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field-label">{tr("金额（元）")}</span>
            <input className="input" data-testid="ledger-amount" inputMode="decimal" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="0" />
          </label>
        </div>
        <div className="form-grid">
          <label className="field">
            <span className="field-label">{tr("备注")}</span>
            <input className="input" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder={tr("例：场地定金")} />
          </label>
          <label className="field">
            <span className="field-label">{tr("记录人")}</span>
            <input className="input" value={form.createdBy} onChange={(e) => setForm({ ...form, createdBy: e.target.value })} placeholder={tr("例：秦燕")} />
          </label>
        </div>
        <div className="btn-row">
          <button className="btn btn-primary" data-testid="ledger-submit" onClick={submit}>{tr("记一笔")}</button>
        </div>
      </Card>

      <Card className="pad">
        <SectionHead title={tr("账目明细")} desc={tr("按时间倒序，最近的在最上面。")} action={<span className="muted">{ledger.length} {tr("笔")}</span>} />
        {ledger.length === 0 ? (
          <div className="empty">{tr("还没有账目。先记第一笔（比如场地定金）。")}</div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>{tr("日期")}</th><th>{tr("类型")}</th><th>{tr("分类")}</th><th>{tr("金额")}</th><th>{tr("备注")}</th><th>{tr("记录人")}</th><th /></tr>
              </thead>
              <tbody>
                {ledger.map((entry) => (
                  <tr key={entry.id}>
                    <td className="mono">{entry.date}</td>
                    <td>{entry.direction === "income" ? tr("收入") : tr("支出")}</td>
                    <td>{entry.category}</td>
                    <td className={entry.direction === 'income' ? 'ledger-in' : 'ledger-out'}>{money(entry.amount)}</td>
                    <td>{entry.note || '—'}</td>
                    <td>{entry.createdBy}</td>
                    <td><button className="btn btn-sm btn-danger" onClick={() => removeLedgerEntry(entry.id)}>{tr("删除")}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {summary.byCategory.length > 0 ? (
          <div className="ledger-breakdown">
            {summary.byCategory.map((row) => (
              <div className="ledger-row" key={row.category}>
                <span>{row.category}</span>
                <span className="ledger-out">-{money(row.expense)}</span>
                <span className="ledger-in">+{money(row.income)}</span>
              </div>
            ))}
          </div>
        ) : null}
      </Card>
    </div>
  )
}
