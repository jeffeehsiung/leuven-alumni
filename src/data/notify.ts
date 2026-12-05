/**
 * 后台通知：优先走企业微信机器人，未配置则退回本地日志。
 *
 * 企业微信 webhook 不需要主体认证，个人也能建，5 分钟搞定：
 * 群设置 → 群机器人 → 添加 → 复制 Webhook 地址。
 */
export interface NotifyResult {
  readonly channel: string
  readonly ok: boolean
}

function apiBase(): string | null {
  const base = import.meta.env.VITE_API_URL
  return base ? base.replace(/\/$/, '') : null
}

export async function notifyBackend(title: string, body: string): Promise<NotifyResult> {
  const base = apiBase()
  if (!base) return { channel: '本地通知（未接 webhook）', ok: true }
  try {
    const response = await fetch(`${base}/api/notify`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title, body }),
    })
    return { channel: '企业微信 Webhook', ok: response.ok }
  } catch {
    return { channel: '企业微信 Webhook（失败）', ok: false }
  }
}
