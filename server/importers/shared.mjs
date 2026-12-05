/**
 * 导入器共用工具。
 *
 * 设计约束：
 *   1. 只做纯字符串处理，不碰网络（fetch 单独一层），方便单测
 *   2. 所有正则都是单次线性扫描，整体 O(n)，n = HTML 长度（上限 800KB）
 */

export const MAX_HTML_BYTES = 800_000
export const FETCH_TIMEOUT_MS = 12_000

/** 抓页面。时间 O(1)，空间 O(n)（HTML 内容本身） */
export async function fetchPage(url) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
  try {
    const response = await fetch(url.href, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'user-agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36',
        accept: 'text/html,application/xhtml+xml',
        'accept-language': 'zh-CN,zh;q=0.9,en;q=0.8',
      },
    })
    if (!response.ok) {
      throw Object.assign(new Error(`抓取失败：HTTP ${response.status}`), { code: 'fetch' })
    }
    return (await response.text()).slice(0, MAX_HTML_BYTES)
  } finally {
    clearTimeout(timer)
  }
}

/** <meta property="og:title" content="...">，时间 O(n) */
export function metaContent(html, name) {
  const patterns = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]*content=["']([^"']*)["']`, 'i'),
    new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${name}["']`, 'i'),
  ]
  for (const pattern of patterns) {
    const match = html.match(pattern)
    if (match) return decodeEntities(match[1])
  }
  return ''
}

/** schema.org 微数据：取 itemprop="x" 的 content 属性 */
export function itempropContent(html, prop) {
  const match = html.match(new RegExp(`itemprop=["']${prop}["'][^>]*content=["']([^"']*)["']`, 'i'))
  return match ? decodeEntities(match[1]) : ''
}

/** schema.org 微数据：取 itemprop="x" 标签内的文字 */
export function itempropText(html, prop) {
  const match = html.match(new RegExp(`itemprop=["']${prop}["'][^>]*>([\\s\\S]*?)</`, 'i'))
  return match ? stripTags(match[1]) : ''
}

export function stripTags(value) {
  return decodeEntities(value.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
}

export function decodeEntities(value) {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&rsquo;/g, '’')
    .replace(/&nbsp;/g, ' ')
}

/**
 * ISO 时间 → 上海时区的 { date, time }。
 * 活动基本都在中国办，统一按 Asia/Shanghai 展示，避免服务器在 UTC 时差 8 小时。
 */
export function shanghaiParts(iso) {
  if (!iso) return { date: '', time: '' }
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return { date: '', time: '' }
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Shanghai',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  )
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` }
}

/** 从一段文字里挑价格：优先 ¥/RMB 后面的数字 */
export function pickPrice(text) {
  const match = text.match(/(?:¥|￥|RMB)\s*([\d,]+)|([\d,]+)\s*(?:RMB|元)/i)
  return match ? (match[1] ?? match[2]).replace(/,/g, '') : ''
}

/** 统一的空草稿，保证前端拿到的字段永远齐全 */
export function emptyDraft() {
  return {
    title: '',
    date: '',
    time: '',
    endTime: '',
    venue: '',
    capacity: 0,
    price: '',
    summary: '',
    registered: 0,
  }
}
