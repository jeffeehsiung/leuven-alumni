import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'],
})
const page = await browser.newPage()
await page.setViewport({ width: 794, height: 1123, deviceScaleFactor: 2 })
await page.goto('file:///Volumes/T7/code/leuven-alumni/docs/print/demo-card.html', { waitUntil: 'networkidle0' })
await new Promise((r) => setTimeout(r, 600))
await page.screenshot({ path: 'screenshots/v11-card.png', fullPage: true })
const h = await page.evaluate(() => document.body.scrollHeight)
console.log('页面高度', h, 'px（A4 ≈ 1123px）')
await browser.close()
