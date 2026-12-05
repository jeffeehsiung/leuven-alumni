import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 2 })
await page.goto('https://jeffeehsiung.github.io/leuven-alumni/?lang=en', { waitUntil: 'networkidle0' })
await wait(2600)
const opts = await page.evaluate(() => [...document.querySelectorAll('[data-testid="event-select"] option')].map(o => `${o.value}`))
console.log('可选活动:', JSON.stringify(opts))
for (const slug of ['kuleuven-2026-winter', 'preview']) {
  await page.evaluate((s) => {
    const sel = document.querySelector('[data-testid="event-select"]')
    const set = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set
    set.call(sel, s); sel.dispatchEvent(new Event('change', { bubbles: true }))
  }, slug)
  await wait(2200)
  console.log(slug, '→ 头部:', await page.evaluate(() => document.querySelector('.brand-title')?.textContent?.trim()))
}
await page.evaluate(() => { [...document.querySelectorAll('button.tab')].find(x=>x.textContent.includes('Events'))?.click() })
await wait(800)
console.log('口令:', await page.evaluate(() => document.querySelector('[data-testid="copy-passcode"]')?.textContent?.trim()))
await page.screenshot({ path: 'screenshots/v59-live-switcher.png' })
await browser.close()
