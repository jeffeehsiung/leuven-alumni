import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
await page.goto('https://jeffeehsiung.github.io/leuven-alumni/?lang=en', { waitUntil: 'networkidle0' })
await wait(2200)
await page.select('[data-testid="role-select"]', 'admin')
await wait(500)
const gate = await page.$('[data-testid="admin-passcode"]')
if (gate) { await page.type('[data-testid="admin-passcode"]', 'kuleuven'); await page.click('[data-testid="admin-passcode-ok"]'); await wait(1500) }
await page.evaluate(() => { [...document.querySelectorAll('button.tab')].find(x=>x.textContent.includes('Admin'))?.click() })
await wait(900)
const hit = await page.evaluate(() => {
  const ui = [...document.querySelectorAll('.main .field-label, .main .field-hint, .main .hint, .main option, .main .chip, .main .btn, .main .section-title, .main .stat-label, .main .empty, .main .tag, .main .notice')]
  return [...new Set(ui.map(e => e.textContent.trim()).filter(s => /[\u4e00-\u9fa5]/.test(s)))]
})
console.log(JSON.stringify(hit))
await browser.close()
