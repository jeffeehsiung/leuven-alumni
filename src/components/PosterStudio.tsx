import { useEffect, useRef, useState } from 'react'
import { autoStyleFor, getPosterStyle, POSTER_STYLES, renderPoster, type PosterEvent } from '../domain/poster'
import { Modal } from '../ui'

interface Props {
  readonly open: boolean
  readonly onClose: () => void
  readonly event: PosterEvent & { readonly slug: string }
  /** 已确认 / 已打款的赞助商（Logo 会印在海报上） */
  readonly sponsors: ReadonlyArray<{ readonly name: string; readonly logoUrl: string }>
  /** 该活动已保存的风格；空字符串表示还没选过 */
  readonly savedStyleId: string
  readonly onStyleChange: (styleId: string) => void
}

const loadLogo = (url: string): Promise<HTMLImageElement | null> =>
  new Promise((resolve) => {
    if (!url) return resolve(null)
    const image = new Image()
    // 跨域图片必须带 crossOrigin，否则画上 canvas 会污染，导出 PNG 直接抛错
    image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = () => resolve(null)
    image.src = url
    // 对方服务器不返回 CORS 头时，4 秒后放弃，退化成文字
    setTimeout(() => resolve(null), 4000)
  })

export default function PosterStudio({ open, onClose, event, sponsors, savedStyleId, onStyleChange }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // 没选过就按活动稳定分配：同一场活动每次打开都是同一个风格
  const seed = event.slug || event.title
  const [styleId, setStyleId] = useState('')
  const activeStyleId = styleId || savedStyleId || autoStyleFor(seed)
  const [ready, setReady] = useState(false)
  const [copied, setCopied] = useState(false)

  const url = typeof window === 'undefined'
    ? ''
    : `${window.location.origin}${window.location.pathname}?event=${encodeURIComponent(event.slug)}`

  useEffect(() => {
    if (!open) return
    let cancelled = false

    const draw = async () => {
      const canvas = canvasRef.current
      if (!canvas) return

      // 等字体加载完再画，否则中文可能退回默认字体、行宽算错
      if (document.fonts?.ready) await document.fonts.ready

      // 二维码按需加载，不进主包
      const QRCode = (await import('qrcode')).default
      const qr = document.createElement('canvas')
      await QRCode.toCanvas(qr, url, { width: 600, margin: 1 })

      const loaded = await Promise.all(
        sponsors.map(async (sponsor) => ({
          name: sponsor.name,
          image: await loadLogo(sponsor.logoUrl),
        })),
      )

      if (cancelled) return
      renderPoster(canvas, {
        event: { ...event, sponsors: loaded },
        url,
        style: getPosterStyle(activeStyleId),
        qr,
      })
      setReady(true)
    }

    void draw()
    return () => {
      cancelled = true
    }
  }, [open, activeStyleId, event, url, sponsors])

  const download = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.toBlob((blob) => {
      if (!blob) return
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = `${event.title.replace(/[\\/:*?"<>|]/g, '')}-海报.png`
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 2000)
    }, 'image/png')
  }

  return (
    <Modal open={open} onClose={onClose} title="活动海报" wide>
      <div className="poster-studio">
        <div className="poster-preview">
          <canvas ref={canvasRef} className="poster-canvas" />
        </div>

        <div className="poster-controls">
          <div className="field-label">风格</div>
          <div className="chip-row">
            {POSTER_STYLES.map((style) => (
              <button
                key={style.id}
                className={'chip' + (activeStyleId === style.id ? ' chip-on' : '')}
                data-testid={`poster-style-${style.id}`}
                onClick={() => {
                  setStyleId(style.id)
                  onStyleChange(style.id)
                }}
              >
                {style.name}
              </button>
            ))}
            <button
              className="chip chip-ghost"
              onClick={() => {
                const index = POSTER_STYLES.findIndex((style) => style.id === activeStyleId)
                const next = POSTER_STYLES[(index + 1) % POSTER_STYLES.length].id
                setStyleId(next)
                onStyleChange(next)
              }}
            >
              换一个 ↻
            </button>
          </div>

          <div className="poster-url">
            <span className="muted small">二维码指向</span>
            <code>{url.replace(/^https?:\/\//, '')}</code>
          </div>

          <div className="btn-row">
            <button className="btn btn-primary" onClick={download} disabled={!ready}>
              下载 PNG（1080×1440）
            </button>
            <button
              className="btn btn-ghost"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(url)
                  setCopied(true)
                  setTimeout(() => setCopied(false), 1500)
                } catch {
                  window.prompt('复制报名链接：', url)
                }
              }}
            >
              {copied ? '已复制 ✓' : '复制报名链接'}
            </button>
          </div>

          <p className="muted small">
            海报直接生成 PNG，可发朋友圈、印 A4。二维码指向这个活动的报名页，换风格不会改变链接。
            {savedStyleId
              ? '当前风格已保存到这个活动，下次打开还是它。'
              : '还没手动选过，系统按活动自动分配了一个；点任意风格就会固定下来。'}
          </p>
        </div>
      </div>
    </Modal>
  )
}
