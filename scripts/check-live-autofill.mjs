import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
await page.setViewport({ width: 1280, height: 1000, deviceScaleFactor: 2 })
await page.goto('https://jeffeehsiung.github.io/leuven-alumni/?lang=en&tab=register&event=belgian-christmas', { waitUntil: 'networkidle0' })
await wait(2800)
await page.type('[data-testid="reg-lookup"]', 'Recurring')
await wait(700)
await page.evaluate(() => document.querySelector('.lookup-hit')?.click())
await wait(800)
console.log('表单:', await page.evaluate(() => ({
  name: document.querySelector('[data-testid="reg-name"]')?.value,
  cohort: document.querySelector('[data-testid="reg-cohort"]')?.value,
  email: document.querySelector('[data-testid="reg-email"]')?.value,
  wechat: document.querySelector('[data-testid="reg-wechat"]')?.value,
  industry: document.querySelector('[data-testid="reg-industry"]')?.value,
})))
console.log('提示:', await page.evaluate(() => (document.body.innerText.match(/Imported[^\n]*|已带出[^\n]*/) || [''])[0]))
await page.screenshot({ path: 'screenshots/v63-autofill.png' })
await browser.close()
