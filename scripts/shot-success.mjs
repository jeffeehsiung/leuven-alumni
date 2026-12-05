import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'],
})
const page = await browser.newPage()
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await page.setViewport({ width: 1280, height: 1100, deviceScaleFactor: 2 })
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle0' })
await wait(800)
await page.evaluate(() => {
  const t = [...document.querySelectorAll('button.tab')].find((b) => b.textContent.includes('报名'))
  t?.click()
})
await wait(600)
await page.type('[data-testid="reg-name"]', '林可')
await page.type('[data-testid="reg-cohort"]', '2016')
await page.select('[data-testid="reg-industry"]', '生物医药/医疗')
await page.type('[data-testid="reg-company"]', '某生物科技')
await page.type('[data-testid="reg-email"]', 'linke@example.com')
await page.click('[data-testid="reg-submit"]')
await wait(1200)
await page.screenshot({ path: 'screenshots/v6-success-card.png' })
console.log('ok')
await browser.close()
