import { useEffect, useRef, useState } from 'react'
import { tr, useI18n } from '../i18n'
import { autoStyleFor, getPosterStyle, POSTER_STYLES, renderPoster, type PosterEvent } from '../domain/poster'
import { Modal } from '../ui'

interface Props {
  readonly open: boolean
  readonly onClose: () => void
  readonly event: PosterEvent & {
    readonly slug: string
    readonly theme?: string
    readonly greeting?: string
    readonly checkInTime?: string
    readonly startTime?: string
    readonly endTime?: string
    readonly dressCode?: string
    readonly notes?: string
  }
  /** 保存海报补充信息（主题/招呼语/时刻/着装/注意事项） */
  readonly onDetailsChange: (patch: Record<string, string>) => void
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

export default function PosterStudio({
  open, onClose, event, sponsors, savedStyleId, onStyleChange, onDetailsChange,
}: Props) {
  const { lang } = useI18n()
  const [details, setDetails] = useState({
    greeting: '', theme: '', checkInTime: '', startTime: '', endTime: '', dressCode: '', notes: '', host: '',
  })
  const [showDetails, setShowDetails] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // 没选过就按活动稳定分配：同一场活动每次打开都是同一个风格
  const seed = event.slug || event.title
  const [styleId, setStyleId] = useState('')
  const activeStyleId = styleId || savedStyleId || autoStyleFor(seed)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  // 打开时用活动里已存的值初始化表单
  useEffect(() => {
    if (!open) return
    setError('')
    setDetails({
      greeting: event.greeting ?? '',
      theme: event.theme ?? '',
      checkInTime: event.checkInTime ?? '',
      startTime: event.startTime ?? '',
      endTime: event.endTime ?? '',
      dressCode: event.dressCode ?? '',
      notes: event.notes ?? '',
      host: event.host ?? '',
    })
  }, [open, event.greeting, event.theme, event.checkInTime, event.startTime, event.endTime, event.dressCode, event.notes, event.host])

  // 父组件每次渲染都会传新的对象/数组，用内容做 key，避免无意义重绘
  const eventKey = [
    event.slug, event.title, event.date, event.venue, event.host, event.summary,
  ].join('|')
  const sponsorsKey = sponsors.map((item) => `${item.name}:${item.logoUrl}`).join('|')

  const url = typeof window === 'undefined'
    ? ''
    : `${window.location.origin}${window.location.pathname}?event=${encodeURIComponent(event.slug)}`

  useEffect(() => {
    if (!open) return
    setError('')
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
        event: {
          ...event,
          greeting: details.greeting,
          theme: details.theme,
          checkInTime: details.checkInTime,
          startTime: details.startTime,
          endTime: details.endTime,
          dressCode: details.dressCode,
          notes: details.notes,
          host: details.host || event.host,
          sponsors: loaded,
        },
        url,
        lang,
        style: getPosterStyle(activeStyleId),
        qr,
      })
      setReady(true)
    }

    void draw().catch((reason) => {
      // 画布失败时给出提示，而不是留一块空白
      setReady(false)
      setError(reason instanceof Error ? reason.message : String(reason))
      console.error('[poster] render failed', reason)
    })
    return () => {
      cancelled = true
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, activeStyleId, eventKey, sponsorsKey, url, details, lang])

  const download = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.toBlob((blob) => {
      if (!blob) return
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = `${(event.titleEn && lang === 'en' ? event.titleEn : event.title).replace(/[\\/:*?"<>|]/g, '')}${lang === 'en' ? '-poster' : '-海报'}.png`
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 2000)
    }, 'image/png')
  }

  return (
    <Modal open={open} onClose={onClose} title={tr("活动海报")} wide>
      <div className="poster-studio">
        <div className="poster-preview">
          <canvas ref={canvasRef} className="poster-canvas" />
        </div>

        <div className="poster-controls">
          <div className="field-label">{tr("风格")}</div>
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
                {lang === 'en' && style.nameEn ? style.nameEn : style.name}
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
            >{tr("换一个 ↻")}</button>
          </div>

          <button
            className="btn btn-ghost btn-sm"
            onClick={() => setShowDetails((value) => !value)}
          >
            {showDetails ? tr('收起补充信息 ▴') : tr('补充信息（主题 / 时刻 / 着装 / 注意事项）▾')}
          </button>

          {showDetails ? (
            <div className="poster-details">
              <label className="field">
                <span className="field-label">{tr("招呼语")}</span>
                <input
                  className="input"
                  value={details.greeting}
                  onChange={(e) => setDetails({ ...details, greeting: e.target.value })}
                  onBlur={() => onDetailsChange({ greeting: details.greeting })}
                  placeholder="Welcome to join our annual gathering"
                />
              </label>
              <label className="field">
                <span className="field-label">{tr("活动主题")}</span>
                <input
                  className="input"
                  value={details.theme}
                  onChange={(e) => setDetails({ ...details, theme: e.target.value })}
                  onBlur={() => onDetailsChange({ theme: details.theme })}
                  placeholder={tr("把「听报告」换成「认识人」")}
                />
              </label>
              <div className="poster-times">
                {([
                  ['checkInTime', tr('报到')],
                  ['startTime', tr('开始')],
                  ['endTime', tr('结束')],
                ] as const).map(([key, label]) => (
                  <label className="field" key={key}>
                    <span className="field-label">{label}</span>
                    <input
                      className="input"
                      value={details[key]}
                      onChange={(e) => setDetails({ ...details, [key]: e.target.value })}
                      onBlur={() => onDetailsChange({ [key]: details[key] })}
                      placeholder="18:30"
                    />
                  </label>
                ))}
              </div>
              <label className="field">
                <span className="field-label">{tr("着装要求")}</span>
                <input
                  className="input"
                  value={details.dressCode}
                  onChange={(e) => setDetails({ ...details, dressCode: e.target.value })}
                  onBlur={() => onDetailsChange({ dressCode: details.dressCode })}
                  placeholder="Smart casual"
                />
              </label>
              <label className="field">
                <span className="field-label">{tr("注意事项")}</span>
                <textarea
                  className="input textarea"
                  rows={3}
                  value={details.notes}
                  onChange={(e) => setDetails({ ...details, notes: e.target.value })}
                  onBlur={() => onDetailsChange({ notes: details.notes })}
                  placeholder={tr("名额 160 人，报满即止。活动全程有摄影，报名即视为同意使用照片。")}
                />
              </label>
              <label className="field">
                <span className="field-label">{tr("活动方")}</span>
                <input
                  className="input"
                  value={details.host}
                  onChange={(e) => setDetails({ ...details, host: e.target.value })}
                  onBlur={() => onDetailsChange({ host: details.host })}
                  placeholder={tr("鲁汶大学华东校友会 / 华南 / 北京…")}
                />
              </label>
            </div>
          ) : null}

          <div className="poster-url">
            <span className="muted small">{tr("二维码指向")}</span>
            <code>{url.replace(/^https?:\/\//, '')}</code>
          </div>

          <div className="btn-row">
            {error ? (
              <div className="notice notice-warn">
                {tr('海报生成失败，请刷新页面重试。')}
                <span className="muted small"> ({error.slice(0, 80)})</span>
              </div>
            ) : null}
            <button className="btn btn-primary" onClick={download} disabled={!ready}>{tr("下载 PNG（1080×1600）")}</button>
            <button
              className="btn btn-ghost"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(url)
                  setCopied(true)
                  setTimeout(() => setCopied(false), 1500)
                } catch {
                  window.prompt(tr('复制报名链接：'), url)
                }
              }}
            >
              {copied ? tr('已复制 ✓') : tr('复制报名链接')}
            </button>
          </div>

          <p className="muted small">
            {tr('海报直接生成 PNG，可发朋友圈、印 A4。二维码指向这个活动的报名页，换风格不会改变链接。')}
            {savedStyleId ? tr('当前风格已保存到这个活动，下次打开还是它。') : tr('还没手动选过，系统按活动自动分配了一个；点任意风格就会固定下来。')}
          </p>
        </div>
      </div>
    </Modal>
  )
}
