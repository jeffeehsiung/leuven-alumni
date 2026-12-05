/**
 * 演示用的管理员口令（不是真正的认证）。
 *
 * 客户端不能自己校验口令——写在 JS 里的密码等于公开。
 * 这里只负责「记住用户输入的口令」，真正的校验在服务端（x-admin-passcode）。
 */
const KEY = 'leuven-admin-passcode'

export function getPasscode(): string {
  try {
    return sessionStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

export function setPasscode(value: string): void {
  try {
    sessionStorage.setItem(KEY, value)
  } catch {
    /* ignore */
  }
}

export function clearPasscode(): void {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
}

/** 向服务端确认口令是否正确 */
export async function verifyPasscode(baseUrl: string, passcode: string): Promise<boolean> {
  try {
    const response = await fetch(`${baseUrl.replace(/\/$/, '')}/api/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ passcode }),
    })
    return response.ok
  } catch {
    return false
  }
}

/** 当前是否需要口令：只有连后端时才需要；本地演示不需要 */
export function needsPasscode(): boolean {
  return import.meta.env.VITE_DATA_SOURCE === 'http'
}

export function apiBase(): string {
  return import.meta.env.VITE_API_URL ?? ''
}
