import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message))
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
await page.setCacheEnabled(false)
await page.setViewport({ width: 1320, height: 1300 })
await page.goto('http://localhost:4173/?lang=en', { waitUntil: 'networkidle0' })
await wait(1500)
await page.select('[data-testid="role-select"]', 'admin')
await wait(500)
const gate = await page.$('[data-testid="admin-passcode"]')
if (gate) { await page.type('[data-testid="admin-passcode"]', 'kuleuven'); await page.click('[data-testid="admin-passcode-ok"]'); await wait(1200) }
await page.evaluate(() => { const b=[...document.querySelectorAll('button.tab')].find(x=>x.textContent.includes('Events')); b?.click() })
await wait(700)
await page.evaluate(() => { document.querySelector('.event-card, .event')?.click() })
await wait(700)
await page.evaluate(() => { const b=[...document.querySelectorAll('.modal button')].find(x=>/poster|Poster|海报/i.test(x.textContent)); b?.click() })
await wait(2500)
const panel = await page.evaluate(() => document.querySelector('.poster-side, .poster-controls')?.innerText)
console.log('侧栏文字:\n', panel)
// 点 Details
const hasDetails = await page.evaluate(() => Boolean([...document.querySelectorAll('button')].find(b=>/Details|详情/i.test(b.textContent))))
console.log('有 Details 按钮:', hasDetails)
if (hasDetails) {
  await page.evaluate(() => { [...document.querySelectorAll('button')].find(b=>/Details|详情/i.test(b.textContent))?.click() })
  await wait(800)
  const fields = await page.evaluate(() => [...document.querySelectorAll('.poster-details input, .poster-details textarea, .poster-details label, .modal input')].slice(0, 12).map(n => (n.placeholder || n.textContent || n.value || '').trim()).filter(Boolean))
  console.log('详情字段:', JSON.stringify(fields))
}
console.log('错误:', JSON.stringify(errors.slice(0,5)))
await browser.close()
