import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'],
})
const page = await browser.newPage()
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await page.setViewport({ width: 1440, height: 1050, deviceScaleFactor: 2 })
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle0' })
await wait(800)

// 活动 → 提交一笔赞助
await page.evaluate(() => {
  const t = [...document.querySelectorAll('button.tab')].find((b) => b.textContent.includes('活动'))
  t?.click()
})
await wait(600)
await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === '我要赞助')
  b?.click()
})
await wait(500)
await page.evaluate(() => {
  const b = [...document.querySelectorAll('.sponsor-amount')].find((x) => x.textContent.includes('1k'))
  b?.click()
})
await wait(200)
await page.type('[data-testid="sponsor-company"]', '示例科技')
await page.evaluate(() => {
  const b = [...document.querySelectorAll('.modal button')].find((x) => x.textContent.trim() === '提交意向')
  b?.click()
})
await wait(700)
await page.evaluate(() => document.querySelector('.modal-mask')?.click())
await wait(300)

// 管理者 → 后台 → 赞助跟进
await page.select('[data-testid="role-select"]', 'admin')
await wait(500)
await page.evaluate(() => {
  const t = [...document.querySelectorAll('button.tab')].find((b) => b.textContent.includes('后台'))
  t?.click()
})
await wait(800)
await page.evaluate(() => {
  const el = document.querySelector('[data-testid^="sponsor-status-"]')
  el?.scrollIntoView({ block: 'center' })
})
await wait(300)
await page.screenshot({ path: 'screenshots/v5-sponsor-board.png' })
console.log('ok')
await browser.close()
