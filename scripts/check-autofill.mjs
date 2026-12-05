import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
await page.setViewport({ width: 1280, height: 1000, deviceScaleFactor: 2 })
await page.goto('https://jeffeehsiung.github.io/leuven-alumni/?lang=en&tab=register&event=belgian-christmas', { waitUntil: 'networkidle0' })
await wait(2600)
await page.type('[data-testid="reg-lookup"]', 'Recurring')
await wait(700)
const hits = await page.evaluate(() => [...document.querySelectorAll('.lookup-hit')].map((n) => n.textContent.trim()))
console.log('搜索结果:', JSON.stringify(hits))
if (hits.length) {
  await page.click('.lookup-hit')
  await wait(700)
  console.log('自动带出:', await page.evaluate(() => ({
    name: document.querySelector('[data-testid="reg-name"]')?.value,
    cohort: document.querySelector('[data-testid="reg-cohort"]')?.value,
    email: document.querySelector('[data-testid="reg-email"]')?.value,
    wechat: document.querySelector('[data-testid="reg-wechat"]')?.value,
  })))
  await page.screenshot({ path: 'screenshots/v63-autofill.png' })
}
await browser.close()
