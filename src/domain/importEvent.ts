/**
 * 活动文本解析：把海报文案（或 OCR 出来的文字）变成结构化活动。
 *
 * 为什么不用大模型：这里没有 API Key，也不该为了填一个表单把活动文案发到第三方。
 * 规则解析在「海报」这种格式化文本上命中率足够高，而且完全离线、可测。
 */

export interface ParsedEvent {
  readonly title: string
  readonly date: string
  readonly time: string
  readonly venue: string
  readonly price: string
  readonly capacity: number
  readonly kind: string
  readonly summary: string
  /** 命中了哪些字段，用来在界面上提示「这些需要你确认」 */
  readonly hits: readonly string[]
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 时间 O(L)，空间 O(1)，L = 文本行数 */
export function parseEventText(raw: string, today: Date = new Date()): ParsedEvent {
  const text = raw.replace(/\r/g, '')
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean)
  const hits: string[] = []

  /* ---------- 日期 ---------- */
  let date = ''
  const iso = text.match(/(20\d{2})[-/.年](\d{1,2})[-/.月](\d{1,2})/)
  const cn = text.match(/(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]/)
  const en = text.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*(\d{1,2})/i)

  if (iso) {
    date = `${iso[1]}-${pad(Number(iso[2]))}-${pad(Number(iso[3]))}`
    hits.push('日期')
  } else if (cn || en) {
    const month = cn ? Number(cn[1]) : MONTHS[(en as RegExpMatchArray)[1].toLowerCase().slice(0, 3)]
    const day = Number(cn ? cn[2] : (en as RegExpMatchArray)[2])
    // 没写年份：取「下一次出现」的那一年。
    // 用「当天 00:00」比较，避免时区与时分秒让边界日忽左忽右。
    let year = today.getFullYear()
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate())
    const candidate = new Date(year, month - 1, day)
    if (candidate.getTime() < startOfToday.getTime()) year += 1
    date = `${year}-${pad(month)}-${pad(day)}`
    hits.push('日期（年份按最近一次推断）')
  }

  /* ---------- 时间 ---------- */
  let time = ''
  const colon = text.match(/\b(\d{1,2})[:：](\d{2})\b/)
  const hh = text.match(/\b(\d{1,2})\s*[hH]\s*(\d{2})\b/)
  const ampm = text.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i)
  if (colon) {
    time = `${pad(Number(colon[1]))}:${colon[2]}`
    hits.push('时间')
  } else if (hh) {
    time = `${pad(Number(hh[1]))}:${hh[2]}`
    hits.push('时间')
  } else if (ampm) {
    let hour = Number(ampm[1]) % 12
    if (ampm[3].toLowerCase() === 'pm') hour += 12
    time = `${pad(hour)}:${ampm[2] ?? '00'}`
    hits.push('时间')
  }

  /* ---------- 价格 ---------- */
  let price = ''
  // 海报里常有「礼物上限 100RMB」这种干扰项，优先取 MENU / 票价 那一行
  const priceLine = lines.find(
    (line) => /(menu|price|票价|费用|每位|per person)/i.test(line) && /\d/.test(line),
  )
  const pickNumber = (line: string): string | null => {
    const m = line.match(/(?:¥|￥|RMB|rmb)?\s*([\d,]{2,})\s*(?:RMB|rmb|元|¥|￥)?/)
    return m ? m[1].replace(/,/g, '') : null
  }
  const fromLine = priceLine ? pickNumber(priceLine) : null
  const anywhere = text.match(/(?:¥|￥|RMB|rmb)\s*([\d,]+)/) ?? text.match(/([\d,]+)\s*(?:RMB|rmb|元)/)
  price = fromLine ?? anywhere?.[1]?.replace(/,/g, '') ?? ''
  if (price) hits.push('价格')

  /* ---------- 人数 ---------- */
  let capacity = 0
  // 只在明确跟人数单位时才算，避免把「MAX 100RMB」当成人数
  const cap =
    text.match(/(?:限|最多|容量|capacity|max)\s*(\d{1,3})\s*(?:人|people|pax|seats)/i) ??
    text.match(/(\d{1,3})\s*(?:人|people|pax)/i)
  if (cap) {
    capacity = Number(cap[1])
    hits.push('人数上限')
  }

  /* ---------- 地点 ---------- */
  let venue = ''
  const venueLine = lines.find((line) =>
    /(路|街|号|广场|大厦|酒店|中心|园区|Street|Road|Avenue|Floor|Room)/i.test(line),
  )
  if (venueLine) {
    venue = venueLine.slice(0, 60)
    hits.push('地点')
  }

  /* ---------- 时间 + 标题 ---------- */
  const isChristmas = /christmas|圣诞/i.test(text)
  const isDinner = /dinner|晚宴|聚餐|派对|party/i.test(text)
  const kind = isDinner ? '聚餐 / 派对' : '年度聚会'

  const titleLine =
    lines.find((line) => /(聚会|沙龙|年会|晚宴|派对|论坛|参访|christmas|meetup|party)/i.test(line)) ??
    lines[0] ??
    ''
  const title = titleLine.replace(/^[^\w\u4e00-\u9fa5]+/, '').slice(0, 40) || '未命名活动'

  const summary = lines.filter((line) => line !== titleLine).slice(0, 2).join(' / ').slice(0, 120)

  return { title, date, time, venue, price, capacity, kind, summary, hits }
}
