import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
await page.setCacheEnabled(false)
await page.setViewport({ width: 1280, height: 1200 })
await page.goto('http://localhost:4173/?lang=en', { waitUntil: 'networkidle0' })
await wait(1200)
await page.select('[data-testid="role-select"]', 'admin')
await wait(500)
const gate = await page.$('[data-testid="admin-passcode"]')
if (gate) {
  await page.type('[data-testid="admin-passcode"]', 'kuleuven')
  await page.click('[data-testid="admin-passcode-ok"]')
  await wait(1000)
}
for (const label of ['E-Card', 'Check-in', 'Seating', 'Ledger', 'Admin']) {
  await page.evaluate((l) => {
    const b = [...document.querySelectorAll('button.tab')].find(x => x.textContent.includes(l))
    b?.click()
  }, label)
  await wait(500)
  const left = await page.evaluate(() => {
    const main = document.querySelector('.main')
    const ui = [...main.querySelectorAll('.field-label, .field-hint, .hint, option, .chip, .btn, .section-title, .stat-label, .empty')]
    return [...new Set(ui.map(el => el.textContent.trim()).filter(s => /[\u4e00-\u9fa5]/.test(s)))].slice(0, 8)
  })
  console.log(label + ':', JSON.stringify(left))
}
await browser.close()
