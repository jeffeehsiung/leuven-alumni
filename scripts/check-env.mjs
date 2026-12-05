#!/usr/bin/env node
/**
 * 部署前自检：告诉你还缺哪些环境变量。
 * 用法：node scripts/check-env.mjs
 */
import { existsSync, readFileSync } from 'node:fs'

function loadEnv(path = '.env') {
  if (!existsSync(path)) return {}
  const out = {}
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    out[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim()
  }
  return out
}

const file = loadEnv()
const env = { ...file, ...process.env }

const rows = []
const check = (name, required, hint, validate) => {
  const value = env[name] ?? ''
  let ok = value.length > 0
  let note = value ? '已设置' : '未设置'
  if (ok && validate) {
    const result = validate(value)
    ok = result.ok
    note = result.note
  }
  rows.push({ name, required, ok, note, hint })
}

check('DATABASE_URL', true, 'Neon / Supabase 连接串，非本地要带 sslmode=require', (v) => {
  if (!/^postgres(ql)?:\/\//.test(v)) return { ok: false, note: '格式不对，应以 postgresql:// 开头' }
  if (!v.includes('localhost') && !v.includes('sslmode=')) return { ok: false, note: '远程库建议加 ?sslmode=require' }
  return { ok: true, note: '格式正常' }
})

check('WECOM_WEBHOOK', false, '企业微信群机器人地址，不填则只在后台记日志', (v) =>
  v.startsWith('https://qyapi.weixin.qq.com/') ? { ok: true, note: '格式正常' } : { ok: false, note: '不是企业微信 webhook 地址' },
)

check('RESEND_API_KEY', false, 'Resend API Key，不填则不发确认邮件', (v) =>
  v.startsWith('re_') ? { ok: true, note: '格式正常' } : { ok: false, note: 'Resend Key 通常以 re_ 开头' },
)

check('MAIL_FROM', false, '发件人地址，用测试域名可写 onboarding@resend.dev')

check('VITE_API_URL', false, '前端要连的 API 地址；设了它还要把 VITE_DATA_SOURCE 改成 http', (v) =>
  /^https?:\/\//.test(v) ? { ok: true, note: '格式正常' } : { ok: false, note: '应以 http(s):// 开头' },
)

console.log('\n环境变量自检\n' + '─'.repeat(64))
for (const row of rows) {
  const mark = row.ok ? '✅' : row.required ? '❌' : '⚪'
  console.log(`${mark} ${row.name.padEnd(18)} ${row.note}`)
  if (!row.ok) console.log(`   └ ${row.hint}`)
}

const missingRequired = rows.filter((r) => r.required && !r.ok)
console.log('─'.repeat(64))
if (missingRequired.length > 0) {
  console.log(`还缺 ${missingRequired.length} 个必填项。补齐后再部署。\n`)
  process.exit(1)
}
const httpMode = (env.VITE_DATA_SOURCE ?? '') === 'http'
console.log(httpMode ? '可以部署到「连数据库」模式。' : '当前是本地存储模式（不连后端也能跑）。')
console.log('提示：VITE_* 变量是构建期注入，改完要重新 build。\n')
