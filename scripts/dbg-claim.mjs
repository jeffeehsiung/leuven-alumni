import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
const errs = []
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message))
page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 160)) })
await page.setViewport({ width: 1280, height: 1000 })
await page.goto('https://jeffeehsiung.github.io/leuven-alumni/?lang=en&tab=register&event=belgian-christmas', { waitUntil: 'networkidle0' })
await wait(2800)
await page.type('[data-testid="reg-lookup"]', 'Recurring')
await wait(800)
const before = await page.evaluate(() => document.querySelectorAll('.lookup-hit').length)
await page.evaluate(() => document.querySelector('.lookup-hit')?.click())
await wait(900)
console.log('hits:', before, '| errors:', JSON.stringify(errs.slice(0, 3)))
console.log('form:', await page.evaluate(() => ({
  name: document.querySelector('[data-testid="reg-name"]')?.value,
  cohort: document.querySelector('[data-testid="reg-cohort"]')?.value,
  claimed: document.body.innerText.includes('imported') || document.body.innerText.includes('已带出'),
})))
await browser.close()
