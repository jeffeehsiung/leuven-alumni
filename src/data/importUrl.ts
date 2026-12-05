/**
 * 从活动链接（目前支持活动行）抓取活动信息。
 * 抓取在后端做，前端只负责展示与编辑——避免浏览器 CORS 和登录态问题。
 */
export interface ImportedDraft {
  readonly title: string
  readonly date: string
  readonly time: string
  readonly endTime: string
  readonly venue: string
  readonly capacity: number
  readonly price: string
  readonly summary: string
  readonly registered: number
}

export type ImportUrlResult =
  | { readonly ok: true; readonly draft: ImportedDraft }
  | { readonly ok: false; readonly error: string }

import { getPasscode } from './auth'

export async function importEventFromUrl(url: string): Promise<ImportUrlResult> {
  const base =
    import.meta.env.VITE_DATA_SOURCE === 'http' ? import.meta.env.VITE_API_URL : ''
  if (!base) {
    return { ok: false, error: '这个功能需要后端支持：当前是本地存储模式，没有 API 可抓取。' }
  }
  try {
    const response = await fetch(`${base.replace(/\/$/, '')}/api/import-url`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-admin-passcode': getPasscode() },
      body: JSON.stringify({ url }),
    })
    const payload = (await response.json()) as { ok?: boolean; draft?: ImportedDraft; error?: string }
    if (!payload.ok || !payload.draft) {
      return { ok: false, error: payload.error ?? '没能识别这个链接' }
    }
    return { ok: true, draft: payload.draft }
  } catch (error) {
    return { ok: false, error: '抓取失败：' + (error instanceof Error ? error.message : String(error)) }
  }
}
