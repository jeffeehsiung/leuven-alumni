import puppeteer from 'puppeteer-core'
const EXEC = '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'
const URL = 'https://jeffeehsiung.github.io/leuven-alumni/'
const errors = []
const browser = await puppeteer.launch({ executablePath: EXEC, headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'] })
const page = await browser.newPage()
await page.setViewport({ width: 1280, height: 860, deviceScaleFactor: 2 })
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
await page.goto(URL, { waitUntil: 'networkidle0', timeout: 60000 })
await page.screenshot({ path: 'screenshots/14-live-pages.png' })
const info = await page.evaluate(() => ({
  title: document.title,
  stats: document.querySelectorAll('.stat').length,
  tabs: document.querySelectorAll('button.tab').length,
}))
console.log(JSON.stringify({ url: URL, ...info, errors }, null, 2))
await browser.close()
