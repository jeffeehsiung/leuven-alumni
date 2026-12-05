/**
 * 活动行（huodongxing.com）
 *
 * 页面里有个 `var ativityJson = {...}`（对方自己的拼写），
 * 里面是完整的事件对象，比 meta 标签全得多。
 */
import { emptyDraft, metaContent, shanghaiParts } from './shared.mjs'

export const huodongxingAdapter = {
  id: 'huodongxing',
  label: '活动行',
  hosts: ['www.huodongxing.com', 'huodongxing.com'],

  /** 时间 O(n)，空间 O(1)（除匹配到的 JSON 片段） */
  extract(html) {
    const draft = emptyDraft()

    draft.title = metaContent(html, 'og:title')
    draft.summary = metaContent(html, 'og:description').replace(/,活动时间.*$/, '')

    const jsonMatch = html.match(/var\s+ativityJson\s*=\s*(\{[\s\S]*?\})\s*\n/)
    if (!jsonMatch) return draft

    let event
    try {
      event = JSON.parse(jsonMatch[1])
    } catch {
      return draft
    }

    const timestamp = (value) => Number(String(value ?? '').match(/\d+/)?.[0] ?? 0)
    const start = timestamp(event.Start) ? new Date(timestamp(event.Start)).toISOString() : ''
    const end = timestamp(event.End) ? new Date(timestamp(event.End)).toISOString() : ''
    const startParts = shanghaiParts(start)
    const endParts = shanghaiParts(end)

    const ticket = Array.isArray(event.ActivityTickets) ? event.ActivityTickets[0] : null

    return {
      ...draft,
      title: event.Title ? String(event.Title).trim() : draft.title,
      date: startParts.date,
      time: startParts.time,
      endTime: endParts.time,
      venue: [event.City, event.Address].filter(Boolean).join(' · '),
      capacity: Number(event.MaxInstance) || 0,
      price: ticket?.Price ? String(ticket.Price) : '',
      registered: Number(event.InstanceNumber) || 0,
    }
  },
}
