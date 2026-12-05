import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'],
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await page.setViewport({ width: 1280, height: 1200, deviceScaleFactor: 2 })
await page.goto('http://localhost:5273/', { waitUntil: 'networkidle0' })
await wait(1500)
await page.select('[data-testid="role-select"]', 'admin')
await wait(600)
await page.evaluate(() => {
  const t = [...document.querySelectorAll('button.tab')].find((b) => b.textContent.includes('活动'))
  t?.click()
})
await wait(700)
await page.click('[data-testid="import-open"]')
await wait(500)
await page.type('[data-testid="import-url"]', 'https://www.huodongxing.com/event/1889140448300?td=4802523929956')
await page.click('[data-testid="import-url-run"]')
await wait(6000)
await page.screenshot({ path: 'screenshots/v10-url-import.png' })
const info = await page.evaluate(() => ({
  hits: document.querySelector('.import-hits')?.textContent,
  title: document.querySelector('.import-preview input')?.value,
  inputs: [...document.querySelectorAll('.import-preview input')].map((i) => i.value),
}))
console.log(JSON.stringify({ info, errors }, null, 2))
await browser.close()
