import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
for (const [w, h, label] of [[390, 844, '手机'], [1280, 900, '笔电']]) {
  const page = await browser.newPage()
  const errs = []
  page.on('pageerror', (e) => errs.push(e.message))
  await page.setCacheEnabled(false)
  await page.setViewport({ width: w, height: h })
  await page.goto('http://localhost:4173/?lang=en', { waitUntil: 'networkidle0' })
  await wait(1400)
  await page.select('[data-testid="role-select"]', 'admin')
  await wait(500)
  const gate = await page.$('[data-testid="admin-passcode"]')
  if (gate) { await page.type('[data-testid="admin-passcode"]', 'kuleuven'); await page.click('[data-testid="admin-passcode-ok"]'); await wait(1100) }
  await page.evaluate(() => { [...document.querySelectorAll('button.tab')].find(x=>x.textContent.includes('E-Card'))?.click() })
  await wait(800)
  await page.click('[data-testid="card-picker-open"]')
  await wait(600)
  const info = await page.evaluate(() => {
    const modal = document.querySelector('.modal')
    const list = document.querySelector('.picker-list')
    const rect = modal?.getBoundingClientRect()
    const overflowing = list ? list.scrollHeight > list.clientHeight : false
    return {
      modal: rect ? `${Math.round(rect.width)}x${Math.round(rect.height)}` : 'none',
      rows: document.querySelectorAll('[data-testid="card-picker-item"]').length,
      scrolls: overflowing,
      searchVisible: Boolean(document.querySelector('[data-testid="card-picker-search"]')),
      bodiesOverlap: rect ? rect.bottom > window.innerHeight : false,
    }
  })
  console.log(`${label} ${w}px:`, JSON.stringify(info), 'errors', JSON.stringify(errs.slice(0,2)))
  await page.screenshot({ path: `screenshots/v52-picker-${w}.png` })
  await page.close()
}
await browser.close()
