import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'],
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()) })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

await page.goto('https://jeffeehsiung.github.io/leuven-alumni/', { waitUntil: 'networkidle0' })
await wait(1500)

const heroBefore = await page.evaluate(() => document.querySelector('.hero-num')?.textContent)

await page.evaluate(() => {
  const t = [...document.querySelectorAll('button.tab')].find((b) => b.textContent.includes('报名'))
  t?.click()
})
await wait(700)
await page.type('[data-testid="reg-name"]', '线上验收')
await page.type('[data-testid="reg-cohort"]', '2014')
await page.select('[data-testid="reg-industry"]', '半导体/集成电路')
await page.type('[data-testid="reg-email"]', 'live-check@example.com')
await page.click('[data-testid="reg-submit"]')
await wait(2500)

const after = await page.evaluate(() => ({
  success: !!document.querySelector('.success-mark'),
  code: document.querySelector('.ecard-code')?.textContent,
  card: document.querySelector('.ecard-name')?.textContent,
}))
await page.screenshot({ path: 'screenshots/live-e2e.png' })
console.log(JSON.stringify({ heroBefore, after, errors }, null, 2))
await browser.close()
