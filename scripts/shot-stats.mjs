import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'],
})
const page = await browser.newPage()
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await page.setViewport({ width: 1440, height: 1200, deviceScaleFactor: 2 })
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle0' })
await wait(800)
await page.select('[data-testid="role-select"]', 'observer')
await wait(500)
await page.evaluate(() => {
  const t = [...document.querySelectorAll('button.tab')].find((b) => b.textContent.includes('数据'))
  t?.click()
})
await wait(800)
await page.screenshot({ path: 'screenshots/v7-stats.png' })
const info = await page.evaluate(() => ({
  tabs: [...document.querySelectorAll('button.tab')].map((b) => b.textContent.trim()),
  bars: document.querySelectorAll('.bar-row').length,
  peers: document.querySelectorAll('.peer-group').length,
}))
console.log(JSON.stringify(info))
await browser.close()
