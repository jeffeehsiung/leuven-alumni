#!/usr/bin/env node
/**
 * 把活动提醒推送到企业微信群。
 *
 * 用法：
 *   WECOM_WEBHOOK="https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=xxx" node scripts/wecom.mjs
 *   node scripts/wecom.mjs --dry-run            # 只打印，不发送
 *
 * 在群机器人页面 https://work.weixin.qq.com/ 群设置 → 群机器人 → 添加，即可拿到 webhook。
 * 企业微信 webhook 不需要主体认证，个人也能建，5 分钟搞定，完全免费。
 */

const webhook = process.env.WECOM_WEBHOOK || ''
const site = process.env.SITE_URL || 'http://localhost:4173'
const dryRun = process.argv.includes('--dry-run')

const now = new Date()
const fmt = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})
const today = fmt.format(now)

const content = [
  '**鲁汶上海校友会 · 活动提醒**',
  `> 日期：${today}`,
  '',
  '报名表已开放，填了行业和关键词，现场才能帮你找到对的人。',
  '',
  `[打开活动操作台](${site})`,
].join('\n')

const payload = {
  msgtype: 'markdown',
  markdown: { content },
}

if (dryRun || !webhook) {
  console.log('[dry-run] 未发送。payload =')
  console.log(JSON.stringify(payload, null, 2))
  if (!webhook) console.log('\n提示：设置环境变量 WECOM_WEBHOOK 后才会真正发送。')
  process.exit(0)
}

const res = await fetch(webhook, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(payload),
})
const text = await res.text()
console.log('HTTP', res.status, text)
if (!res.ok) process.exit(1)
