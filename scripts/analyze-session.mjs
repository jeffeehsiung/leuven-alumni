import { readFileSync } from 'node:fs'

const file = process.argv[2] ?? 'debug/session.log'
const lines = readFileSync(file, 'utf8').split('\n').filter(Boolean)

const buckets = {
  pageError: [],
  consoleError: [],
  http: [],
  reqFail: [],
  ui: [],
  nav: [],
}

for (const line of lines) {
  if (line.includes('[PAGEERROR]')) buckets.pageError.push(line)
  else if (line.includes('[console.error]')) buckets.consoleError.push(line)
  else if (line.includes('[HTTP ')) buckets.http.push(line)
  else if (line.includes('[REQFAIL]')) buckets.reqFail.push(line)
  else if (line.includes('[ui]')) buckets.ui.push(line)
  else if (line.includes('[nav]')) buckets.nav.push(line)
}

const dedupe = (rows) => [...new Set(rows.map((r) => r.replace(/^\S+\s+/, '')))]

console.log('=== 会话摘要 ===')
console.log('总日志行:', lines.length, '| 操作:', buckets.ui.length, '| 页面跳转:', buckets.nav.length)
console.log('\n--- 页面错误 (' + buckets.pageError.length + ') ---')
console.log(dedupe(buckets.pageError).slice(0, 12).join('\n') || '无')
console.log('\n--- console.error (' + buckets.consoleError.length + ') ---')
console.log(dedupe(buckets.consoleError).slice(0, 12).join('\n') || '无')
console.log('\n--- HTTP 4xx/5xx (' + buckets.http.length + ') ---')
console.log(dedupe(buckets.http).slice(0, 12).join('\n') || '无')
console.log('\n--- 请求失败 (' + buckets.reqFail.length + ') ---')
console.log(dedupe(buckets.reqFail).slice(0, 12).join('\n') || '无')
console.log('\n--- 操作路径（最后 40 步） ---')
console.log(buckets.ui.slice(-40).map((l) => l.replace(/^\S+\s+/, '')).join('\n') || '无')
