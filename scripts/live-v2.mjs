import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'],
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
await page.setViewport({ width: 1360, height: 1000, deviceScaleFactor: 2 })
await page.goto('https://jeffeehsiung.github.io/leuven-alumni/', { waitUntil: 'networkidle0' })
await new Promise((r) => setTimeout(r, 900))
await page.evaluate(() => {
  const b = [...document.querySelectorAll('button.tab')].find((x) => x.textContent.includes('活动'))
  b?.click()
})
await new Promise((r) => setTimeout(r, 800))
await page.screenshot({ path: 'screenshots/live-events.png' })
const info = await page.evaluate(() => ({
  tabs: [...document.querySelectorAll('button.tab')].map((b) => b.textContent.trim()),
  cards: document.querySelectorAll('.event-card').length,
}))
console.log(JSON.stringify({ info, errors }, null, 2))
await browser.close()
