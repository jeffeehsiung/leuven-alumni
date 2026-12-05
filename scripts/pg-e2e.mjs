import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new',
  args: ['--no-sandbox', '--hide-scrollbars'],
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()) })
await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 2 })
await page.goto('http://localhost:5273/', { waitUntil: 'networkidle0' })
await new Promise((r) => setTimeout(r, 1200))

const before = await page.evaluate(() => document.querySelector('.hero-num')?.textContent)

// 后台 → 恢复演示数据（12 人），应写回 Postgres
await page.evaluate(() => {
  const tab = [...document.querySelectorAll('button.tab')].find((b) => b.textContent.includes('后台'))
  tab?.click()
})
await new Promise((r) => setTimeout(r, 600))
await page.evaluate(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '恢复演示数据')
  btn?.click()
})
await new Promise((r) => setTimeout(r, 2500))

await page.evaluate(() => {
  const tab = [...document.querySelectorAll('button.tab')].find((b) => b.textContent.includes('概览'))
  tab?.click()
})
await new Promise((r) => setTimeout(r, 800))
const after = await page.evaluate(() => document.querySelector('.hero-num')?.textContent)
await page.screenshot({ path: 'screenshots/pg-mode.png' })
console.log(JSON.stringify({ before, after, errors }, null, 2))
await browser.close()
