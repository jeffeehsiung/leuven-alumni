import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'],
})
const page = await browser.newPage()
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 2 })
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle0' })
await wait(800)
await page.evaluate(() => {
  const tab = [...document.querySelectorAll('button.tab')].find((b) => b.textContent.includes('活动'))
  tab?.click()
})
await wait(700)
await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === '我要赞助')
  b?.click()
})
await wait(600)
await page.evaluate(() => {
  const btn = [...document.querySelectorAll('.sponsor-amount')].find((b) => b.textContent.includes('1k'))
  btn?.click()
})
await wait(400)
await page.screenshot({ path: 'screenshots/v4-sponsor.png' })
console.log('ok')
await browser.close()
