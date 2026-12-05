import puppeteer from 'puppeteer-core'
const EXEC = '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'
const browser = await puppeteer.launch({ executablePath: EXEC, headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'] })
const page = await browser.newPage()
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true })
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle0' })
await page.screenshot({ path: 'screenshots/07-mobile-home.png' })
await page.evaluate(() => {
  const b = [...document.querySelectorAll('button.tab')].find((x) => x.textContent.includes('名帖墙'))
  b?.click()
})
await new Promise((r) => setTimeout(r, 400))
await page.screenshot({ path: 'screenshots/08-mobile-wall.png' })
await browser.close()
console.log('mobile ok')
