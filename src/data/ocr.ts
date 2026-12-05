/**
 * 图片 OCR：只在用户点「识别图片」时才从 CDN 加载 tesseract.js，
 * 不进主包，也不上传图片到任何服务器。
 */
const CDN = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js'

declare global {
  interface Window {
    Tesseract?: {
      recognize: (
        image: File | string,
        lang: string,
        options?: { logger?: (m: unknown) => void },
      ) => Promise<{ data: { text: string } }>
    }
  }
}

let loader: Promise<void> | null = null

function loadScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('no window'))
  if (window.Tesseract) return Promise.resolve()
  if (loader) return loader

  loader = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = CDN
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => {
      loader = null
      reject(new Error('OCR 引擎加载失败（可能没网或被墙）'))
    }
    document.head.appendChild(script)
  })
  return loader
}

/** 时间取决于图片大小，一张海报通常 10–30 秒 */
export async function recognizeImage(
  file: File,
  onProgress?: (label: string) => void,
): Promise<string> {
  onProgress?.('加载 OCR 引擎…')
  await loadScript()
  onProgress?.('识别中（首次会下载语言包，约 15MB）…')
  const result = await window.Tesseract!.recognize(file, 'eng+chi_sim', {
    logger: (m: unknown) => {
      const info = m as { status?: string; progress?: number }
      if (info.status === 'recognizing text' && typeof info.progress === 'number') {
        onProgress?.(`识别中 ${Math.round(info.progress * 100)}%`)
      }
    },
  })
  return result.data.text
}
