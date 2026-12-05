import { useEffect, useRef, useState } from 'react'
import { getPosterStyle, POSTER_STYLES, renderPoster, type PosterEvent } from '../domain/poster'
import { Modal } from '../ui'

interface Props {
  readonly open: boolean
  readonly onClose: () => void
  readonly event: PosterEvent & { readonly slug: string }
}

export default function PosterStudio({ open, onClose, event }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [styleId, setStyleId] = useState(POSTER_STYLES[0].id)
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

      if (cancelled) return
      renderPoster(canvas, { event, url, style: getPosterStyle(styleId), qr })
      setReady(true)
    }

    void draw()
    return () => {
      cancelled = true
    }
  }, [open, styleId, event, url])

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
                className={'chip' + (styleId === style.id ? ' chip-on' : '')}
                onClick={() => setStyleId(style.id)}
              >
                {style.name}
              </button>
            ))}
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
          </p>
        </div>
      </div>
    </Modal>
  )
}
