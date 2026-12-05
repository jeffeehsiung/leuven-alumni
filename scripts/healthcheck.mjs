#!/usr/bin/env node
/**
 * 一键检查线上三处：前端、API、数据库。
 * 用法：node scripts/healthcheck.mjs [apiBase]
 */
const FRONT = process.env.FRONT_URL ?? 'https://jeffeehsiung.github.io/leuven-alumni/'
const API = process.argv[2] ?? process.env.API_URL ?? 'https://leuven-alumni-iota.vercel.app'

const timed = async (label, fn) => {
  const start = Date.now()
  try {
    const value = await fn()
    console.log(`✅ ${label.padEnd(14)} ${Date.now() - start}ms  ${value}`)
  } catch (error) {
    console.log(`❌ ${label.padEnd(14)} ${Date.now() - start}ms  ${error.message}`)
    process.exitCode = 1
  }
}

await timed('前端', async () => {
  const res = await fetch(FRONT)
  if (!res.ok) throw new Error('HTTP ' + res.status)
  const html = await res.text()
  if (!html.includes('校友会')) throw new Error('页面内容不对')
  return 'HTTP 200'
})

await timed('API health', async () => {
  const res = await fetch(`${API}/api/health`)
  const json = await res.json()
  if (!json.ok) throw new Error('db 未连通')
  return 'db ok'
})

await timed('API snapshot', async () => {
  const res = await fetch(`${API}/api/snapshot?event=2027-shanghai`)
  const { snapshot } = await res.json()
  if (!snapshot) throw new Error('快照为空')
  return `${snapshot.participants.length} 人 · rev ${snapshot.rev}`
})
