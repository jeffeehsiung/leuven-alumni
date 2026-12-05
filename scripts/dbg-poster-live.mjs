import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
const errors = []
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message))
await page.setCacheEnabled(false)
await page.setViewport({ width: 1320, height: 1300, deviceScaleFactor: 2 })
await page.goto('https://jeffeehsiung.github.io/leuven-alumni/?lang=en', { waitUntil: 'networkidle0' })
await wait(2200)
await page.select('[data-testid="role-select"]', 'admin')
await wait(600)
const gate = await page.$('[data-testid="admin-passcode"]')
if (gate) {
  await page.type('[data-testid="admin-passcode"]', 'kuleuven')
  await page.click('[data-testid="admin-passcode-ok"]')
  await wait(1500)
}
await page.evaluate(() => { const b=[...document.querySelectorAll('button.tab')].find(x=>x.textContent.includes('Events')); b?.click() })
await wait(900)
await page.evaluate(() => { const c=document.querySelector('.event-card, .event'); c?.click() })
await wait(900)
const btns = await page.evaluate(() => [...document.querySelectorAll('.modal button')].map(b => b.textContent.trim()))
console.log('弹窗按钮:', JSON.stringify(btns))
await page.evaluate(() => { const b=[...document.querySelectorAll('.modal button')].find(x=>/poster|Poster|海报/i.test(x.textContent)); b?.click() })
await wait(3500)
const info = await page.evaluate(() => {
  const c = document.querySelector('.poster-canvas')
  if (!c) return { canvas: 'none', poster: document.querySelector('.poster-preview')?.innerText?.slice(0, 200) }
  const ctx = c.getContext('2d')
  const d = ctx.getImageData(0, 0, c.width, c.height).data
  const nonBlank = d.filter((v, i) => i % 4 !== 3 && v !== 0).length
  return { canvas: `${c.width}x${c.height}`, nonBlank }
})
console.log('画布:', JSON.stringify(info))
console.log('错误:', JSON.stringify(errors.slice(0, 6), null, 1))
await page.screenshot({ path: 'screenshots/debug-poster-live.png', fullPage: false })
await browser.close()
