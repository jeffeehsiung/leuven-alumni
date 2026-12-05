/**
 * 管理员会话。
 *
 * 客户端不能自己校验口令——写在 JS 里的密码等于公开。
 * 这里只负责保存服务端签发的令牌（有过期时间），真正的校验在服务端。
 * 口令本身只在登录那一刻发出去，之后一律用令牌。
 */
const TOKEN_KEY = 'leuven-admin-session'
const PASSCODE_KEY = 'leuven-admin-passcode'

export function getToken(): string {
  try {
    const raw = sessionStorage.getItem(TOKEN_KEY)
    if (!raw) return ''
    const parsed = JSON.parse(raw) as { token: string; expiresAt: number }
    if (!parsed?.token || parsed.expiresAt < Date.now()) {
      sessionStorage.removeItem(TOKEN_KEY)
      return ''
    }
    return parsed.token
  } catch {
    return ''
  }
}

export function setToken(token: string, expiresAt: number): void {
  try {
    sessionStorage.setItem(TOKEN_KEY, JSON.stringify({ token, expiresAt }))
  } catch {
    /* ignore */
  }
}

export function clearToken(): void {
  try {
    sessionStorage.removeItem(TOKEN_KEY)
    sessionStorage.removeItem(PASSCODE_KEY)
  } catch {
    /* ignore */
  }
}

/** 兼容老脚本：某些自动化流程仍直接传口令 */
export function getPasscode(): string {
  try {
    return sessionStorage.getItem(PASSCODE_KEY) ?? ''
  } catch {
    return ''
  }
}

export function setPasscode(value: string): void {
  try {
    sessionStorage.setItem(PASSCODE_KEY, value)
  } catch {
    /* ignore */
  }
}

export function clearPasscode(): void {
  clearToken()
}

/** 向服务端换取令牌；成功则保存 */
export async function verifyPasscode(baseUrl: string, passcode: string): Promise<boolean> {
  try {
    const response = await fetch(`${baseUrl.replace(/\/$/, '')}/api/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ passcode }),
    })
    if (!response.ok) return false
    const body = (await response.json()) as { token?: string; expiresAt?: number }
    if (!body?.token || !body.expiresAt) return false
    setToken(body.token, body.expiresAt)
    setPasscode(passcode)
    return true
  } catch {
    return false
  }
}

/** 是否已登录（有未过期的令牌） */
export function isSignedIn(): boolean {
  return getToken() !== ''
}

/** 当前是否需要登录：只有连后端时才需要；本地演示不需要 */
export function needsPasscode(): boolean {
  return import.meta.env.VITE_DATA_SOURCE === 'http'
}

export function apiBase(): string {
  return import.meta.env.VITE_API_URL ?? ''
}
