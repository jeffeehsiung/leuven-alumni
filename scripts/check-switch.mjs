import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
await page.setCacheEnabled(false)
await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 2 })
await page.goto('http://localhost:4173/?lang=en', { waitUntil: 'networkidle0' })
await wait(1800)
const options = await page.evaluate(() => [...document.querySelectorAll('[data-testid="event-select"] option')].map(o => o.value))
console.log('可选活动:', JSON.stringify(options))
await page.evaluate(() => {
  const sel = document.querySelector('[data-testid="event-select"]')
  const set = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set
  set.call(sel, 'belgian-christmas'); sel.dispatchEvent(new Event('change', { bubbles: true }))
})
await wait(1500)
console.log('切换后标题:', await page.evaluate(() => document.querySelector('[data-testid="event-select"]')?.value))
// 口令提示
await page.evaluate(() => { [...document.querySelectorAll('button.tab')].find(x=>x.textContent.includes('Events'))?.click() })
await wait(700)
console.log('口令提示:', await page.evaluate(() => document.querySelector('[data-testid="copy-passcode"]')?.textContent?.trim()))
await page.screenshot({ path: 'screenshots/v58-switcher.png', clip: { x: 0, y: 0, width: 1280, height: 200 } })
await browser.close()
