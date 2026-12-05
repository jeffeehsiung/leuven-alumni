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

/**
 * 只有 http 模式（连后端）才回落到远程服务。
 * 本地模式（VITE_DATA_SOURCE=local）不该把报名请求打到线上，否则会报 CORS。
 */
function apiBase(): string | null {
  if (import.meta.env.VITE_DATA_SOURCE !== 'http') return null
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

export interface WelcomeMailInput {
  readonly to: string
  readonly name: string
  readonly code: string
  readonly eventTitle: string
  readonly eventDate: string
  readonly venue: string
  readonly cardUrl: string
}

/**
 * 报名确认邮件。没配 Resend Key 时后端返回 { ok:false }，
 * 前端只记录日志，不会让整个报名失败。
 */
export async function sendWelcomeEmail(input: WelcomeMailInput): Promise<NotifyResult> {
  const base = apiBase()
  if (!base) return { channel: '未接后端', ok: false }

  const subject = `报名成功 · ${input.eventTitle}（${input.code}）`
  const html = `
    <div style="font-family:-apple-system,'PingFang SC',sans-serif;max-width:560px;margin:0 auto;color:#101014">
      <p style="font-family:monospace;font-size:11px;letter-spacing:.18em;color:#a8874e">KUL · 校友名片</p>
      <h1 style="font-size:24px;letter-spacing:-.03em;margin:8px 0">${input.name}，报名成功</h1>
      <p style="color:#5f5f68;line-height:1.7">
        ${input.eventTitle}<br>
        ${input.eventDate} · ${input.venue}
      </p>
      <p style="font-size:34px;font-weight:700;letter-spacing:-.03em;margin:24px 0 4px">${input.code}</p>
      <p style="color:#5f5f68;font-size:13px;margin:0">现场凭这个编号签到</p>
      <p style="margin-top:28px">
        <a href="${input.cardUrl}" style="display:inline-block;background:#101014;color:#f7f5f0;text-decoration:none;padding:12px 20px;border-radius:999px;font-size:14px">
          打开校友会页面
        </a>
      </p>
      <p style="color:#8a8a93;font-size:12px;margin-top:28px;line-height:1.7">
        名片在你自己的设备上生成，我们不保存副本。<br>
        如需修改信息，回到报名页重新登记即可。
      </p>
    </div>`

  try {
    const response = await fetch(`${base}/api/email`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ to: input.to, subject, html }),
    })
    const payload = (await response.json().catch(() => ({}))) as {
      delivered?: boolean
      reason?: string
    }
    if (payload.delivered) return { channel: 'Resend', ok: true }
    return {
      channel: payload.reason ?? 'Resend 未配置',
      ok: false,
    }
  } catch (error) {
    return { channel: '发送失败：' + (error instanceof Error ? error.message : ''), ok: false }
  }
}
