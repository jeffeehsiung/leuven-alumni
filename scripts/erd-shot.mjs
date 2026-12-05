import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new',
  args: ['--no-sandbox', '--hide-scrollbars'],
})
const page = await browser.newPage()
await page.setViewport({ width: 1400, height: 940, deviceScaleFactor: 2 })
await page.goto('file:///Volumes/T7/code/leuven-alumni/db/erd.html', { waitUntil: 'networkidle0' })
await new Promise((r) => setTimeout(r, 900))
await page.screenshot({ path: 'db/erd.png' })
await browser.close()
console.log('erd ok')
