import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'],
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 2 })
await page.goto('https://jeffeehsiung.github.io/leuven-alumni/', { waitUntil: 'networkidle0' })
await new Promise((r) => setTimeout(r, 1600))
await page.evaluate(() => {
  const t = [...document.querySelectorAll('button.tab')].find((b) => b.textContent.includes('活动'))
  t?.click()
})
await new Promise((r) => setTimeout(r, 900))
await page.screenshot({ path: 'screenshots/v12-live-events.png' })
const info = await page.evaluate(() => ({
  cards: [...document.querySelectorAll('.event-card .event-title')].map((n) => n.textContent),
}))
console.log(JSON.stringify({ info, errors }))
await browser.close()
