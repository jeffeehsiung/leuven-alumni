import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'

const EXEC = '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'
const PAGE_URL = 'http://localhost:4173/'
const OUT = new URL('../screenshots/', import.meta.url).pathname
mkdirSync(OUT, { recursive: true })

const errors = []
const browser = await puppeteer.launch({
  executablePath: EXEC,
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars'],
})
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 2 })
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()) })
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))

async function clickTab(label) {
  const ok = await page.evaluate((t) => {
    const btn = [...document.querySelectorAll('button.tab')].find((b) => b.textContent.includes(t))
    if (!btn) return false
    btn.click()
    return true
  }, label)
  if (!ok) throw new Error('tab not found: ' + label)
  await new Promise((r) => setTimeout(r, 450))
}

await page.goto(PAGE_URL, { waitUntil: 'networkidle0' })
await page.screenshot({ path: OUT + '01-dashboard.png' })

await clickTab('名帖墙')
await page.screenshot({ path: OUT + '02-wall.png' })

await clickTab('需求墙')
await page.screenshot({ path: OUT + '03-needs.png' })

await clickTab('现场签到')
await page.screenshot({ path: OUT + '04-checkin.png' })

await clickTab('换桌分组')
await page.evaluate(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '生成方案')
  btn?.click()
})
await new Promise((r) => setTimeout(r, 600))
await page.screenshot({ path: OUT + '05-seating.png' })

await clickTab('报名')
await page.screenshot({ path: OUT + '06-register.png' })

const title = await page.title()
const cards = await page.evaluate(() => document.querySelectorAll('.person-card').length)
console.log(JSON.stringify({ title, errorCount: errors.length, errors: errors.slice(0, 5) }, null, 2))
await browser.close()
