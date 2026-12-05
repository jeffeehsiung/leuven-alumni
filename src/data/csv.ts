/**
 * 导出适配器：领域对象 → CSV / 下载。
 * 纯函数（除 download 外），便于单测。
 */
import type { Participant, Suggestion } from '../domain/models'

const QUOTE = '"'
const SEPARATOR = ','
const BOM = '\uFEFF'

function escapeCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value)
  return QUOTE + text.split(QUOTE).join(QUOTE + QUOTE) + QUOTE
}

/** 时间 O(rows × cols)，空间 O(rows × cols) */
function toCsv(headers: readonly string[], rows: readonly (readonly unknown[])[]): string {
  const lines = [headers, ...rows].map((row) => row.map(escapeCell).join(SEPARATOR))
  return BOM + lines.join('\r\n')
}

export function participantsToCSV(people: readonly Participant[]): string {
  const headers = [
    '编号', '姓名', '届别', '专业', '职位', '公司', '公司阶段', '创始人', '创业想法', '创业想法说明',
    '城市', '行业', '关键词',
    '商务合作意向', '商业活动意向', '非商务合作意向', '非商业活动意向',
    '需求类型', '需求描述', '贡献类型', '贡献形式', '贡献说明', '联系方式', '邮箱',
    '是否公开行业', '是否公开公司', '是否公开联系方式', '随行儿童', '饮食禁忌',
    '报名时间', '签到时间',
  ]
  const rows = people.map((p) => [
    p.code, p.name, p.cohort, p.program, p.title, p.company, p.companyStage,
    p.isFounder ? '是' : '否', p.hasStartupIdea ? '是' : '否', p.startupIdeaNote,
    p.city, p.industry, p.keywords.join(' / '),
    p.interests.bizCollab.join(' / '), p.interests.bizEvent.join(' / '),
    p.interests.socialCollab.join(' / '), p.interests.socialEvent.join(' / '),
    p.needTypes.join(' / '), p.needText,
    p.contrib.types.join(' / '), p.contrib.form, p.contrib.note,
    p.contact, p.email,
    p.consent.publishIndustry ? '是' : '否',
    p.consent.publishCompany ? '是' : '否',
    p.consent.publishContact ? '是' : '否',
    String(p.kids), p.dietary, p.registeredAt, p.checkedInAt ?? '',
  ])
  return toCsv(headers, rows)
}

export function suggestionsToCSV(items: readonly Suggestion[]): string {
  const headers = ['分类', '建议内容', '提出人', '匿名', '赞同数', '状态', '组织者回复', '提交时间', '回复时间']
  const rows = items.map((s) => [
    s.cat, s.text, s.anonymous ? '匿名' : s.author || '未署名', s.anonymous ? '是' : '否',
    String(s.votes), s.status, s.reply, s.createdAt, s.repliedAt ?? '',
  ])
  return toCsv(headers, rows)
}

export function download(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime + ';charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function todayStamp(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`
}
