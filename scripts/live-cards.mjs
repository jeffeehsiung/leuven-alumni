import puppeteer from 'puppeteer-core'
const EXEC = '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'
const browser = await puppeteer.launch({ executablePath: EXEC, headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'] })
const page = await browser.newPage()
await page.setViewport({ width: 1360, height: 1000, deviceScaleFactor: 2 })
await page.goto('https://jeffeehsiung.github.io/leuven-alumni/', { waitUntil: 'networkidle0' })
await page.evaluate(() => {
  const b = [...document.querySelectorAll('button.tab')].find((x) => x.textContent.includes('电子名片'))
  b?.click()
})
await new Promise((r) => setTimeout(r, 700))
await page.evaluate(() => window.scrollTo(0, 320))
await new Promise((r) => setTimeout(r, 300))
await page.screenshot({ path: 'screenshots/18-live-cards.png' })
console.log('ok')
await browser.close()
