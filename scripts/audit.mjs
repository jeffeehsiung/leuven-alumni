/**
 * 全站审计：每个角色 × 每个标签页，收集 console 错误、页面异常、横向溢出、空内容。
 * 用法：node scripts/audit.mjs [origin]
 */
import puppeteer from 'puppeteer-core'

async function enterAdmin(page) {
  await page.select('[data-testid="role-select"]', 'admin')
  await new Promise((r) => setTimeout(r, 400))
  const gate = await page.$('[data-testid="admin-passcode"]')
  if (gate) {
    await page.type('[data-testid="admin-passcode"]', process.env.ADMIN_PASSCODE ?? 'kuleuven')
    await page.click('[data-testid="admin-passcode-ok"]')
  }
  // 口令校验是异步的，等角色真的切过去
  for (let i = 0; i < 30; i += 1) {
    const role = await page.evaluate(() => document.querySelector('[data-testid="role-select"]')?.value)
    if (role === 'admin') return
    await new Promise((r) => setTimeout(r, 100))
  }
  throw new Error('切管理员视角失败（口令没通过？）')
}


const ORIGIN = process.argv[2] ?? 'http://localhost:4173/'
const ROLES = ['admin', 'member', 'observer', 'lurker']
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new',
  args: ['--no-sandbox', '--hide-scrollbars'],
})
const page = await browser.newPage()
await page.setViewport({ width: 1280, height: 900 })

let currentRole = ''
let currentTab = ''
const problems = []
page.on('console', (msg) => {
  if (msg.type() === 'error') problems.push({ kind: 'console', role: currentRole, tab: currentTab, text: msg.text().slice(0, 200) })
})
page.on('pageerror', (error) => {
  problems.push({ kind: 'pageerror', role: currentRole, tab: currentTab, text: String(error).slice(0, 200) })
})
page.on('requestfailed', (request) => {
  const url = request.url()
  if (url.startsWith('data:')) return
  problems.push({ kind: 'requestfailed', role: currentRole, tab: currentTab, text: `${url.slice(0, 90)} ${request.failure()?.errorText}` })
})

await page.goto((ORIGIN.includes('?') ? ORIGIN : ORIGIN + '?lang=zh'), { waitUntil: 'networkidle0' })
await wait(1200)

const tabs = async () => page.evaluate(() => [...document.querySelectorAll('button.tab')].map((b) => b.textContent.trim()))

for (const role of ROLES) {
  currentRole = role
  await page.select('[data-testid="role-select"]', role)
  await wait(500)
  const list = await tabs()
  for (const tab of list) {
    currentTab = tab
    await page.evaluate((label) => {
      const button = [...document.querySelectorAll('button.tab')].find((b) => b.textContent.trim() === label)
      button?.click()
    }, tab)
    await wait(450)
    const metrics = await page.evaluate(() => {
      const main = document.querySelector('.main') ?? document.body
      return {
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        chars: main.innerText.replace(/\s+/g, '').length,
        hasEmptyState: Boolean(main.querySelector('.empty')),
        headings: main.querySelectorAll('h1,h2,h3').length,
      }
    })
    if (metrics.overflow > 2) problems.push({ kind: 'overflow', role, tab, text: `${metrics.overflow}px` })
    // 页面上有明确的空状态说明，就不算「白屏」
    if (metrics.chars < 40 && !metrics.hasEmptyState) {
      problems.push({ kind: 'empty', role, tab, text: `${metrics.chars} chars` })
    }
  }
}

await browser.close()
if (problems.length === 0) {
  console.log('✅ 没有发现问题（' + ROLES.length + ' 个角色全页扫过）')
} else {
  console.log(`发现 ${problems.length} 个问题：`)
  for (const item of problems) console.log(`[${item.kind}] ${item.role}/${item.tab} — ${item.text}`)
}
process.exit(problems.length > 0 ? 1 : 0)
