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
await new Promise((r) => setTimeout(r, 1500))
const info = await page.evaluate(() => ({
  hero: document.querySelector('.hero-num')?.textContent,
  demoFlag: Boolean(document.querySelector('.demo-flag')),
}))
await page.screenshot({ path: 'screenshots/v9-clean-live.png' })
console.log(JSON.stringify({ info, errors }))
await browser.close()
