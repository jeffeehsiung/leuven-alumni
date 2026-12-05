/**
 * 轻量本地偏好（与业务数据分开存放）。
 * 目前只有一项：当前查看电子名片时「我是谁」。
 */
const CARD_ME_KEY = 'leuven-card-me'

export function getCardMeId(): string | null {
  try {
    return localStorage.getItem(CARD_ME_KEY)
  } catch {
    return null
  }
}

export function setCardMeId(id: string): void {
  try {
    localStorage.setItem(CARD_ME_KEY, id)
  } catch {
    /* ignore */
  }
}
