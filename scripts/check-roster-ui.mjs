import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
await page.setViewport({ width: 1280, height: 1000, deviceScaleFactor: 2 })
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle0' })
await wait(1000)
await page.select('[data-testid="role-select"]', 'admin')
await wait(400)
await page.evaluate(() => { const b=[...document.querySelectorAll('button.tab')].find(x=>x.textContent.includes('后台')); b?.click() })
await wait(700)
await page.evaluate(() => {
  const el = document.querySelector('[data-testid="roster-text"]')
  const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set
  setter.call(el, 'jeffee 2020 多模態模型  jeffeehsiung')
  el.dispatchEvent(new Event('input', { bubbles: true }))
})
await page.click('[data-testid="roster-parse"]')
await wait(500)
const row = await page.evaluate(() =>
  [...document.querySelectorAll('table tbody tr')].slice(0, 1).map((r) => [...r.children].map((c) => c.textContent.trim()).slice(0, 5).join(' | ')),
)
console.log('解析结果:', JSON.stringify(row))
await page.screenshot({ path: 'screenshots/v25-roster-en.png' })
await browser.close()
