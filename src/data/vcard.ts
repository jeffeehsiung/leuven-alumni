/**
 * 电子名片导出：vCard 3.0 + 纯文本。
 * vCard 可以被 iOS / Android / Outlook 直接导入，不需要任何第三方库。
 */
import { INTEREST_DIMENSIONS } from '../domain/config'
import type { Participant } from '../domain/models'
import { personaLabel } from '../domain/matching'

function escapeVCard(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
}

/** 时间 O(1)，空间 O(1) */
export function toVCard(person: Participant): string {
  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${escapeVCard(person.name)};;;;`,
    `FN:${escapeVCard(person.name)}`,
    `ORG:${escapeVCard(person.company || '')}`,
    `TITLE:${escapeVCard(person.title || personaLabel(person))}`,
    person.contact && person.contact.includes('@')
      ? `EMAIL;TYPE=INTERNET:${escapeVCard(person.contact)}`
      : '',
    person.contact && !person.contact.includes('@')
      ? `X-WECHAT:${escapeVCard(person.contact)}`
      : '',
    `NOTE:${escapeVCard(cardNote(person))}`,
    `X-KUL-COHORT:${escapeVCard(person.cohort)}`,
    `X-KUL-INDUSTRY:${escapeVCard(person.industry)}`,
    'END:VCARD',
  ]
  return lines.filter(Boolean).join('\r\n')
}

function cardNote(person: Participant): string {
  const parts = [
    `${person.cohort} 届 ${person.program || ''}`.trim(),
    `${person.industry} · ${person.companyStage}`,
    personaLabel(person),
  ]
  for (const dimension of INTEREST_DIMENSIONS) {
    const tags = person.interests[dimension.key]
    if (tags.length > 0) parts.push(`${dimension.short}：${tags.join('、')}`)
  }
  if (person.needText) parts.push(`在找：${person.needText}`)
  if (person.contrib.types.length > 0) parts.push(`可提供：${person.contrib.types.join('、')}`)
  return parts.join(' | ')
}

/** 纯文本名片：方便直接粘贴到微信 */
export function toCardText(person: Participant): string {
  const rows: string[] = [
    `${person.name} · ${person.cohort} 届 ${person.program}`,
    `${person.title || personaLabel(person)} @ ${person.company || '—'}`,
    `${person.industry}｜${person.companyStage}`,
  ]
  if (person.isFounder) rows.push('· 创始人')
  if (person.hasStartupIdea && person.startupIdeaNote) rows.push(`· 创业想法：${person.startupIdeaNote}`)

  for (const dimension of INTEREST_DIMENSIONS) {
    const tags = person.interests[dimension.key]
    if (tags.length > 0) rows.push(`${dimension.short}：${tags.join('、')}`)
  }

  if (person.needText) rows.push(`在找：${person.needText}`)
  if (person.contrib.types.length > 0) rows.push(`可提供：${person.contrib.types.join('、')}`)
  if (person.contact) rows.push(`联系：${person.contact}`)
  rows.push(`编号：${person.code}`)
  return rows.join('\n')
}

export function downloadVCard(person: Participant): void {
  const blob = new Blob([toVCard(person)], { type: 'text/vcard;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${person.name}-${person.code}.vcf`
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
