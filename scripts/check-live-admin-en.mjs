import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
await page.setViewport({ width: 1280, height: 1100, deviceScaleFactor: 2 })
await page.goto('https://jeffeehsiung.github.io/leuven-alumni/?lang=en', { waitUntil: 'networkidle0' })
await wait(2200)
await page.select('[data-testid="role-select"]', 'admin')
await wait(500)
const gate = await page.$('[data-testid="admin-passcode"]')
if (gate) {
  await page.type('[data-testid="admin-passcode"]', 'kuleuven')
  await page.click('[data-testid="admin-passcode-ok"]')
  await wait(1200)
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
    return [...new Set(ui.map(el => el.textContent.trim()).filter(s => /[\u4e00-\u9fa5]/.test(s)))].slice(0, 6)
  })
  console.log(label + ':', JSON.stringify(left))
}
await page.screenshot({ path: 'screenshots/v41-admin-en.png' })
await browser.close()
