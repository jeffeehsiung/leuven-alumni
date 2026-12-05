import type { Participant } from './types'

function esc(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v)
  return '"' + s.replace(/"/g, '""') + '"'
}

export function participantsToCSV(people: Participant[]): string {
  const headers = [
    '编号', '姓名', '届别', '专业', '公司', '城市', '行业', '关键词',
    '需求类型', '需求描述', '联系方式', '是否公开行业', '是否公开公司',
    '是否公开联系方式', '随行儿童', '饮食禁忌', '报名时间', '签到时间',
  ]
  const rows = people.map((p) => [
    p.code, p.name, p.cohort, p.program, p.company, p.city, p.industry,
    p.keywords.join(' / '), p.needTypes.join(' / '), p.needText, p.contact,
    p.consent.publishIndustry ? '是' : '否', p.consent.publishCompany ? '是' : '否',
    p.consent.publishContact ? '是' : '否', String(p.kids), p.dietary,
    p.registeredAt, p.checkedInAt ?? '',
  ])
  const body = [headers, ...rows].map((r) => r.map(esc).join(',')).join('\r\n')
  return '\uFEFF' + body
}

export function download(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime + ';charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function todayStamp(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate())
}
