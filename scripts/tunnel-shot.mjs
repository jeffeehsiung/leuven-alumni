import puppeteer from 'puppeteer-core'
const EXEC = '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'
const URL = 'https://e3051115f8f213.app.lhr.life/'
const errors = []
const browser = await puppeteer.launch({ executablePath: EXEC, headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'] })
const page = await browser.newPage()
await page.setViewport({ width: 1280, height: 860, deviceScaleFactor: 2 })
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
await page.goto(URL, { waitUntil: 'networkidle0', timeout: 60000 })
const count = await page.evaluate(() => document.querySelectorAll('.stat').length)
await page.screenshot({ path: 'screenshots/09-public-url.png' })
console.log(JSON.stringify({ url: URL, statCards: count, errors }, null, 2))
await browser.close()
