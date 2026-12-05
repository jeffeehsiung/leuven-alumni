import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new', args: ['--no-sandbox', '--hide-scrollbars', '--disable-web-security'],
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await page.setViewport({ width: 1280, height: 1100, deviceScaleFactor: 2 })
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle0' })
await wait(900)

// 1) 提交赞助（带 logo）
await page.evaluate(() => {
  const t = [...document.querySelectorAll('button.tab')].find((b) => b.textContent.includes('活动'))
  t?.click()
})
await wait(700)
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
await page.type('[data-testid="sponsor-company"]', '示例资本')
await page.type('[data-testid="sponsor-logo"]', 'https://avatars.githubusercontent.com/u/9919?v=4')
await page.evaluate(() => {
  const b = [...document.querySelectorAll('.modal button')].find((x) => x.textContent.trim() === '提交意向')
  b?.click()
})
await wait(700)
await page.evaluate(() => document.querySelector('.modal-mask')?.click())
await wait(400)

// 2) 后台确认赞助
await page.select('[data-testid="role-select"]', 'admin')
await wait(500)
await page.evaluate(() => {
  const t = [...document.querySelectorAll('button.tab')].find((b) => b.textContent.includes('后台'))
  t?.click()
})
await wait(800)
await page.evaluate(() => {
  const sel = document.querySelector('[data-testid^="sponsor-status-"]')
  if (sel) {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set
    setter.call(sel, 'confirmed')
    sel.dispatchEvent(new Event('change', { bubbles: true }))
  }
})
await wait(600)

// 3) 生成海报
await page.evaluate(() => {
  const t = [...document.querySelectorAll('button.tab')].find((b) => b.textContent.includes('活动'))
  t?.click()
})
await wait(700)
await page.evaluate(() => document.querySelectorAll('.event-card')[0]?.click())
await wait(700)
await page.evaluate(() => {
  const b = [...document.querySelectorAll('.modal button')].find((x) => x.textContent.trim() === '生成海报')
  b?.click()
})
await wait(3500)
await page.evaluate(() => {
  const b = [...document.querySelectorAll('.poster-controls .chip')].find((x) => x.textContent.trim() === '鲁汶蓝')
  b?.click()
})
await wait(1800)
const canvas = await page.$('.poster-canvas')
await canvas.screenshot({ path: 'screenshots/poster-sponsor.png' })
console.log(JSON.stringify({ errors }))
await browser.close()
