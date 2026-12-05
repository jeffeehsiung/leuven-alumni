/**
 * 活动海报生成。
 *
 * 为什么用 Canvas 2D 而不是 HTML+截图：
 *   1. 导出 PNG 是确定性的，不依赖 html2canvas 这类「猜样式」的库
 *   2. 字体、行宽、留白都能精确控制，不会被用户的浏览器缩放影响
 *   3. 一份绘制代码同时服务「预览」和「下载」，不会出现所见非所得
 *
 * 复杂度：绘制是 O(W·H) 像素填充 + O(字符数) 排版，一次几十毫秒。
 */

export interface PosterEvent {
  readonly title: string
  /** 英文活动名与地点：英文模板优先用 */
  readonly titleEn?: string
  readonly venueEn?: string
  readonly date: string
  readonly venue: string
  readonly kind: string
  readonly host: string
  readonly time?: string
  readonly summary?: string
  /** 活动主题，标题下的一行 */
  readonly theme?: string
  /** 招呼语，例如 Welcome to join our annual gathering */
  readonly greeting?: string
  /** 报到 / 开始 / 结束（北京时间，HH:mm） */
  readonly checkInTime?: string
  readonly startTime?: string
  readonly endTime?: string
  readonly dressCode?: string
  readonly notes?: string
  /** 已确认/已打款的赞助商，logo 加载失败时 image 为 null，退化成文字 */
  readonly sponsors?: ReadonlyArray<{ name: string; image: HTMLImageElement | null }>
}

import { KU_LEUVEN } from './brand'
import { translate } from '../i18n'

export interface PosterStyle {
  readonly id: string
  readonly name: string
  /** 英文风格名：英文界面显示 */
  readonly nameEn?: string
  readonly ink: string
  readonly mutedInk: string
  readonly accent: string
  readonly displayFont: string
  readonly bodyFont: string
  /** 背景层：纯色 / 渐变 / 图案都在这里画 */
  readonly background: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
  /** 装饰层：雪花、网格、色块 */
  readonly decoration?: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
  /** 二维码放在深色块上还是浅色块上 */
  readonly qrInverted: boolean
  /** 版式微调：页头色块会把标题往下推 */
  readonly layout?: { readonly top?: number; readonly pad?: number }
  /** 标题字重，默认 800；静奢这类风格需要更轻 */
  readonly titleWeight?: number
}

const SANS = '"Plus Jakarta Sans","PingFang SC","Hiragino Sans GB",system-ui,sans-serif'
const SERIF = '"Songti SC","Noto Serif SC",Georgia,serif'

const gradient = (ctx: CanvasRenderingContext2D, w: number, h: number, from: string, to: string) => {
  const g = ctx.createLinearGradient(0, 0, w, h)
  g.addColorStop(0, from)
  g.addColorStop(1, to)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
}

export const POSTER_STYLES: readonly PosterStyle[] = [
  {
    id: 'paper',
    name: '纸质',
    nameEn: 'Paper',
    ink: '#141311',
    mutedInk: '#6b655c',
    accent: '#a8874e',
    displayFont: SERIF,
    bodyFont: SANS,
    qrInverted: false,
    background(ctx, w, h) {
      ctx.fillStyle = '#f6f2e9'
      ctx.fillRect(0, 0, w, h)
      ctx.strokeStyle = 'rgba(20,19,17,0.10)'
      ctx.lineWidth = 2
      ctx.strokeRect(56, 56, w - 112, h - 112)
    },
    decoration(ctx, w, h) {
      ctx.strokeStyle = 'rgba(168,135,78,0.35)'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(96, h * 0.58)
      ctx.lineTo(w - 96, h * 0.58)
      ctx.stroke()
    },
  },
  {
    id: 'midnight',
    name: '深夜蓝',
    nameEn: 'Midnight blue',
    ink: '#f4f1e8',
    mutedInk: 'rgba(244,241,232,0.62)',
    accent: '#d8b26a',
    displayFont: SANS,
    bodyFont: SANS,
    qrInverted: true,
    background(ctx, w, h) {
      gradient(ctx, w, h, '#0f1b33', '#1c3b7a')
    },
    decoration(ctx, w, h) {
      ctx.globalAlpha = 0.16
      ctx.fillStyle = '#6f8fc4'
      ctx.beginPath()
      ctx.arc(w * 0.82, h * 0.16, 260, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(w * 0.12, h * 0.82, 180, 0, Math.PI * 2)
      ctx.fill()
      ctx.globalAlpha = 1
    },
  },
  {
    id: 'festive',
    name: '节日红',
    nameEn: 'Festive red',
    ink: '#fff6e6',
    mutedInk: 'rgba(255,246,230,0.7)',
    accent: '#f0c96b',
    displayFont: SERIF,
    bodyFont: SANS,
    qrInverted: true,
    background(ctx, w, h) {
      gradient(ctx, w, h, '#7c1220', '#3d0a12')
    },
    decoration(ctx, w, h) {
      ctx.fillStyle = 'rgba(255,255,255,0.55)'
      const dots = [[0.1, 0.12], [0.24, 0.07], [0.78, 0.09], [0.9, 0.2], [0.14, 0.72], [0.86, 0.78], [0.68, 0.9], [0.32, 0.88]]
      for (const [x, y] of dots) {
        ctx.beginPath()
        ctx.arc(w * x, h * y, 4, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.strokeStyle = 'rgba(240,201,107,0.5)'
      ctx.lineWidth = 2
      ctx.strokeRect(64, 64, w - 128, h - 128)
    },
  },
  {
    id: 'kuleuven',
    name: '鲁汶蓝',
    nameEn: 'Leuven blue',
    ink: KU_LEUVEN.dark,
    mutedInk: KU_LEUVEN.muted,
    accent: KU_LEUVEN.bg,
    displayFont: SANS,
    bodyFont: SANS,
    qrInverted: false,
    layout: { top: 470, pad: 96 },
    background(ctx, w, h) {
      ctx.fillStyle = KU_LEUVEN.light
      ctx.fillRect(0, 0, w, h)
      // 顶部深蓝色块，对应模板的 headline
      ctx.fillStyle = KU_LEUVEN.dark
      ctx.fillRect(0, 0, w, 300)
      // 亮蓝强调线
      ctx.fillStyle = KU_LEUVEN.bright
      ctx.fillRect(0, 300, w, 10)
      // 色块里的字标
      ctx.fillStyle = '#ffffff'
      ctx.font = `800 44px ${SANS}`
      ctx.fillText('KU LEUVEN', 96, 150)
      ctx.fillStyle = 'rgba(255,255,255,0.72)'
      ctx.font = `600 24px ${SANS}`
      ctx.fillText('ALUMNI · SHANGHAI', 96, 200)
      ctx.fillStyle = 'rgba(255,255,255,0.16)'
      ctx.fillRect(96, 232, w - 192, 2)
    },
  },
  {
    id: 'editorial',
    name: '编辑体',
    nameEn: 'Editorial',
    ink: '#15140f',
    mutedInk: '#6d6a61',
    accent: '#15140f',
    displayFont: SERIF,
    bodyFont: SANS,
    qrInverted: false,
    titleWeight: 700,
    background(ctx, w, h) {
      ctx.fillStyle = '#fbfaf7'
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = '#15140f'
      ctx.fillRect(96, 128, 68, 6)
      ctx.fillRect(96, 150, 34, 3)
    },
    decoration(ctx, w, h) {
      ctx.strokeStyle = 'rgba(21,20,15,0.22)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(96, h * 0.62)
      ctx.lineTo(w - 96, h * 0.62)
      ctx.stroke()
      ctx.fillStyle = 'rgba(21,20,15,0.3)'
      ctx.font = `500 18px ${SANS}`
      ctx.fillText('01 / KU LEUVEN ALUMNI', 96, h - 150)
    },
  },
  {
    id: 'quietlux',
    name: '静奢',
    nameEn: 'Quiet luxe',
    ink: '#2b2723',
    mutedInk: '#8d8577',
    accent: '#b79a62',
    displayFont: SERIF,
    bodyFont: SANS,
    qrInverted: false,
    titleWeight: 500,
    background(ctx, w, h) {
      ctx.fillStyle = '#f4f1ea'
      ctx.fillRect(0, 0, w, h)
      const glow = ctx.createRadialGradient(w * 0.72, h * 0.18, 40, w * 0.72, h * 0.18, 620)
      glow.addColorStop(0, 'rgba(183,154,98,0.20)')
      glow.addColorStop(1, 'rgba(183,154,98,0)')
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, w, h)
      ctx.strokeStyle = 'rgba(183,154,98,0.55)'
      ctx.lineWidth = 1.5
      ctx.strokeRect(64, 64, w - 128, h - 128)
    },
    decoration(ctx, w, h) {
      ctx.fillStyle = 'rgba(183,154,98,0.9)'
      ctx.beginPath()
      ctx.moveTo(w / 2, 112)
      ctx.lineTo(w / 2 + 10, 130)
      ctx.lineTo(w / 2, 148)
      ctx.lineTo(w / 2 - 10, 130)
      ctx.closePath()
      ctx.fill()
    },
  },
  {
    id: 'retroprint',
    name: '复古印刷',
    nameEn: 'Retro print',
    ink: '#1f2a44',
    mutedInk: '#5b6070',
    accent: '#c8452f',
    displayFont: SERIF,
    bodyFont: SANS,
    qrInverted: false,
    titleWeight: 800,
    background(ctx, w, h) {
      ctx.fillStyle = '#ede4d3'
      ctx.fillRect(0, 0, w, h)
      // 套色错位块
      ctx.globalAlpha = 0.9
      ctx.fillStyle = '#c8452f'
      ctx.fillRect(0, 0, w, 26)
      ctx.fillStyle = '#1f2a44'
      ctx.fillRect(0, 26, w, 10)
      ctx.globalAlpha = 1
    },
    decoration(ctx, w, h) {
      // 半调网点
      ctx.fillStyle = 'rgba(31,42,68,0.10)'
      for (let y = 90; y < h; y += 26) {
        for (let x = 40; x < w; x += 26) {
          ctx.beginPath()
          ctx.arc(x, y, 2, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      ctx.strokeStyle = 'rgba(200,69,47,0.6)'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(w - 150, 150, 54, 0, Math.PI * 2)
      ctx.stroke()
      ctx.fillStyle = '#c8452f'
      ctx.font = `700 20px ${SANS}`
      ctx.fillText('2027', w - 186, 158)
    },
  },
  {
    id: 'grid',
    name: '网格',
    nameEn: 'Grid',
    ink: '#0f1218',
    mutedInk: '#5c6270',
    accent: '#2b6cf6',
    displayFont: SANS,
    bodyFont: SANS,
    qrInverted: false,
    background(ctx, w, h) {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, w, h)
      ctx.strokeStyle = 'rgba(15,18,24,0.07)'
      ctx.lineWidth = 1
      for (let x = 0; x <= w; x += 72) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke()
      }
      for (let y = 0; y <= h; y += 72) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke()
      }
    },
    decoration(ctx, w, h) {
      ctx.fillStyle = '#2b6cf6'
      ctx.fillRect(0, 0, w, 18)
      ctx.fillStyle = 'rgba(43,108,246,0.10)'
      ctx.fillRect(w - 380, h - 620, 380, 620)
    },
  },
]

/**
 * 没有手动选过风格时，按活动 id 稳定地分配一个。
 * 用哈希而不是随机：同一场活动每次打开都是同一个风格，不会"每次都变"。
 */
export function autoStyleFor(seed: string): string {
  let hash = 0
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) >>> 0
  }
  return POSTER_STYLES[hash % POSTER_STYLES.length].id
}

export function getPosterStyle(id: string): PosterStyle {
  return POSTER_STYLES.find((style) => style.id === id) ?? POSTER_STYLES[0]
}

/** 按宽度折行，返回行数组。时间 O(字符数)。 */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const lines: string[] = []
  let current = ''
  for (const char of text) {
    const next = current + char
    if (ctx.measureText(next).width > maxWidth && current) {
      lines.push(current)
      current = char
      if (lines.length === maxLines) break
    } else {
      current = next
    }
  }
  if (lines.length < maxLines && current) lines.push(current)
  return lines
}

const formatDate = (date: string): string => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return date
  const [, month, day] = date.split('-')
  return `${Number(month)} 月 ${Number(day)} 日`
}

export interface RenderOptions {
  /** 海报语言：英文模板会换排版与默认招呼语 */
  readonly lang?: 'zh' | 'en'
  readonly event: PosterEvent
  readonly url: string
  readonly style: PosterStyle
  /** 已生成好的二维码画布 */
  readonly qr: HTMLCanvasElement | null
  readonly width?: number
  readonly height?: number
}

/** 时间 O(W·H)，空间 O(1)（画在调用方给的 canvas 上） */
export function renderPoster(canvas: HTMLCanvasElement, options: RenderOptions): void {
  const width = options.width ?? 1080
  const height = options.height ?? 1600
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const { event, style, qr } = options

  ctx.textBaseline = 'alphabetic'
  style.background(ctx, width, height)
  style.decoration?.(ctx, width, height)

  const isEnglish = (options.lang ?? (translate('报到') === 'Check-in' ? 'en' : 'zh')) === 'en'
  const pad = style.layout?.pad ?? 96
  const contentWidth = width - pad * 2
  let cursor = style.layout?.top ?? 250

  const font = (size: number, weight: number, family = style.bodyFont) =>
    `${weight} ${size}px ${family}`

  const drawWrapped = (
    text: string,
    maxWidth: number,
    lineHeight: number,
    maxLines: number,
    color: string,
    size: number,
    weight = 400,
    family = style.bodyFont,
  ) => {
    if (!text) return 0
    ctx.fillStyle = color
    ctx.font = font(size, weight, family)
    const lines = wrap(ctx, text, maxWidth, maxLines)
    lines.forEach((line, index) => {
      ctx.fillText(line, pad, cursor + index * lineHeight)
    })
    const used = lines.length * lineHeight
    cursor += used
    return used
  }

  // 招呼语（英文模板没填时给一句默认的，中文模板保持留白）
  const greeting = event.greeting || (isEnglish ? 'Welcome to our annual gathering' : '')
  if (greeting) {
    ctx.fillStyle = style.accent
    ctx.font = font(isEnglish ? 22 : 26, 600)
    ctx.letterSpacing = isEnglish ? '3px' : '2px'
    const greetingLines = wrap(ctx, greeting, contentWidth, 2)
    greetingLines.forEach((line, index) => {
      ctx.fillText(line, pad, cursor + index * 36)
    })
    ctx.letterSpacing = '0px'
    cursor += greetingLines.length * (isEnglish ? 32 : 36) + (isEnglish ? 46 : 64)
  }

  // 活动名称
  const title = (isEnglish ? event.titleEn || event.title : event.title).trim() || (isEnglish ? 'Event' : '活动')
  let titleSize = isEnglish
    ? title.length > 46 ? 54 : title.length > 28 ? 64 : 76
    : title.length > 20 ? 64 : title.length > 12 ? 78 : 92
  let titleLines: string[] = []
  for (let attempt = 0; attempt < 4; attempt += 1) {
    ctx.font = font(titleSize, style.titleWeight ?? 800, style.displayFont)
    titleLines = wrap(ctx, title, contentWidth, 3)
    if (titleLines.every((line) => ctx.measureText(line).width <= contentWidth)) break
    titleSize -= 8
  }
  ctx.fillStyle = style.ink
  ctx.font = font(titleSize, style.titleWeight ?? 800, style.displayFont)
  titleLines.forEach((line, index) => {
    ctx.fillText(line, pad, cursor + titleSize * 0.86 + index * (titleSize * 1.14))
  })
  cursor += titleLines.length * (titleSize * 1.14) + 34

  // 活动主题
  if (event.theme) {
    drawWrapped(event.theme, contentWidth, 46, 2, style.mutedInk, 34, 500)
    cursor += 26
  }

  // 日期（北京时间）
  const WEEKDAY_ZH = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  const WEEKDAY_EN = ['Sun', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const weekdayIndex = /^\d{4}-\d{2}-\d{2}$/.test(event.date)
    ? new Date(`${event.date}T12:00:00+08:00`).getUTCDay()
    : -1
  const [, month, day] = event.date.split('-')
  const dateLine =
    month && day
      ? isEnglish
        ? `${new Date(`${event.date}T12:00:00+08:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Shanghai' })}${weekdayIndex >= 0 ? ` · ${WEEKDAY_EN[weekdayIndex]}` : ''}`
        : `${event.date.slice(0, 4)} 年 ${Number(month)} 月 ${Number(day)} 日${weekdayIndex >= 0 ? ` · ${WEEKDAY_ZH[weekdayIndex]}` : ''}`
      : event.date

  ctx.fillStyle = style.accent
  ctx.font = font(30, 700)
  ctx.fillText(dateLine, pad, cursor)
  cursor += 46

  // 时间三连：报到 / 开始 / 结束
  const times: Array<[string, string]> = [
    [translate('报到'), event.checkInTime ?? ''],
    [translate('开始'), event.startTime ?? event.time ?? ''],
    [translate('结束'), event.endTime ?? ''],
  ].filter(([, value]) => Boolean(value)) as Array<[string, string]>

  cursor += 6
  if (times.length > 0) {
    const boxWidth = contentWidth
    const cell = boxWidth / times.length
    const boxTop = cursor
    ctx.fillStyle = 'rgba(255,255,255,0.55)'
    ctx.beginPath()
    ctx.roundRect(pad, boxTop, boxWidth, 118, 18)
    ctx.fill()
    times.forEach(([label, value], index) => {
      const x = pad + cell * index + 34
      ctx.fillStyle = style.mutedInk
      ctx.font = font(isEnglish ? 17 : 22, 600)
      ctx.letterSpacing = isEnglish ? '3px' : '3px'
      ctx.fillText(isEnglish ? label.toUpperCase() : label, x, boxTop + 44)
      ctx.letterSpacing = '0px'
      ctx.fillStyle = style.ink
      ctx.font = font(44, 700)
      ctx.fillText(value, x, boxTop + 92)
    })
    cursor = boxTop + 118 + 34
  }


  // 地点
  const venueText = isEnglish ? event.venueEn || event.venue : event.venue
  if (venueText) {
    cursor += 10
    drawWrapped(venueText, contentWidth, 40, 2, style.ink, 30, 500)
  }

  // 注意事项 + 着装
  if (event.notes) {
    cursor += 14
    ctx.fillStyle = style.mutedInk
    ctx.font = font(22, 600)
    ctx.letterSpacing = '3px'
    ctx.fillText(translate('注意事项'), pad, cursor)
    ctx.letterSpacing = '0px'
    cursor += 34
    drawWrapped(event.notes, contentWidth, 36, 4, style.mutedInk, 26, 400)
  }

  if (event.dressCode) {
    cursor += 12
    ctx.fillStyle = style.mutedInk
    ctx.font = font(22, 600)
    ctx.letterSpacing = '3px'
    ctx.fillText(translate('着装要求'), pad, cursor)
    ctx.letterSpacing = '0px'
    cursor += 34
    drawWrapped(event.dressCode, contentWidth, 36, 2, style.mutedInk, 26, 400)
  }

  // 赞助商 Logo：右上角
  const sponsors = event.sponsors ?? []
  if (sponsors.length > 0) {
    const inBand = Boolean(style.layout)
    const logoBox = inBand ? 88 : 76
    const gap = 14
    const list = sponsors.slice(0, 4)
    const totalWidth = list.length * logoBox + (list.length - 1) * gap
    let cursorX = width - pad - totalWidth
    const boxY = inBand ? 104 : 96
    for (const sponsor of list) {
      ctx.fillStyle = 'rgba(255,255,255,0.94)'
      ctx.beginPath()
      ctx.roundRect(cursorX, boxY, logoBox, logoBox, 14)
      ctx.fill()
      if (sponsor.image) {
        const inset = 12
        ctx.save()
        ctx.beginPath()
        ctx.roundRect(cursorX + inset, boxY + inset, logoBox - inset * 2, logoBox - inset * 2, 8)
        ctx.clip()
        ctx.drawImage(sponsor.image, cursorX + inset, boxY + inset, logoBox - inset * 2, logoBox - inset * 2)
        ctx.restore()
      } else {
        ctx.fillStyle = inBand ? '#123c75' : style.ink
        ctx.font = `600 18px ${style.bodyFont}`
        ctx.textAlign = 'center'
        const label = sponsor.name.length > 4 ? sponsor.name.slice(0, 4) : sponsor.name
        ctx.fillText(label, cursorX + logoBox / 2, boxY + logoBox / 2 + 6)
        ctx.textAlign = 'left'
      }
      cursorX += logoBox + gap
    }
  }

  // 主办方 + 二维码（固定在底部）
  const qrSize = 300
  const qrY = height - 300 - 150
  if (qr) {
    ctx.fillStyle = 'rgba(255,255,255,0.94)'
    ctx.beginPath()
    ctx.roundRect(pad - 18, qrY - 18, qrSize + 36, qrSize + 36, 24)
    ctx.fill()
    ctx.drawImage(qr, pad, qrY, qrSize, qrSize)

    ctx.fillStyle = style.ink
    ctx.font = font(34, 700)
    ctx.fillText(translate('扫码报名'), pad + qrSize + 44, qrY + 120)
    ctx.fillStyle = style.mutedInk
    ctx.font = font(24, 500)
    ctx.fillText(translate('微信扫一扫，或长按识别'), pad + qrSize + 44, qrY + 168)
    const shortUrl = options.url.replace(/^https?:\/\//, '')
    ctx.font = font(20, 400)
    wrap(ctx, shortUrl, width - (pad + qrSize + 44) - pad, 2).forEach((line, index) => {
      ctx.fillText(line, pad + qrSize + 44, qrY + 214 + index * 28)
    })
  }

  // 主办方
  ctx.fillStyle = style.mutedInk
  ctx.font = font(22, 600)
  ctx.letterSpacing = '3px'
  ctx.fillText(isEnglish ? 'ORGANISED BY' : '主办', pad, qrY - 120)
  ctx.letterSpacing = '0px'
  ctx.fillStyle = style.ink
  ctx.font = font(30, 700)
  ctx.fillText(event.host || '鲁汶大学上海校友会', pad, qrY - 82)

  // 页脚
  ctx.fillStyle = style.mutedInk
  ctx.font = `500 22px ${style.bodyFont}`
  ctx.fillText('KU Leuven Alumni', pad, height - 84)
  ctx.textAlign = 'right'
  ctx.fillText(`${isEnglish ? 'WeChat' : '微信公众号'} · ${KU_LEUVEN.wechat}`, width - pad, height - 84)
  ctx.textAlign = 'left'
}
