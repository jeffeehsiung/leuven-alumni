import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'],
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
await page.setViewport({ width: 1280, height: 1100, deviceScaleFactor: 2 })
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle0' })
await new Promise((r) => setTimeout(r, 900))
await page.select('[data-testid="role-select"]', 'admin')
await new Promise((r) => setTimeout(r, 500))
await page.evaluate(() => {
  const t = [...document.querySelectorAll('button.tab')].find((b) => b.textContent.includes('活动'))
  t?.click()
})
await new Promise((r) => setTimeout(r, 700))
await page.evaluate(() => document.querySelectorAll('.event-card')[0]?.click())
await new Promise((r) => setTimeout(r, 700))
await page.evaluate(() => {
  const b = [...document.querySelectorAll('.modal button')].find((x) => x.textContent.trim() === '生成海报')
  b?.click()
})
await new Promise((r) => setTimeout(r, 2500))

const styles = ['纸质', '深夜蓝', '节日红', '网格']
for (const [i, name] of styles.entries()) {
  await page.evaluate((n) => {
    const b = [...document.querySelectorAll('.poster-controls .chip')].find((x) => x.textContent.trim() === n)
    b?.click()
  }, name)
  await new Promise((r) => setTimeout(r, 1200))
  const canvas = await page.$('.poster-canvas')
  await canvas.screenshot({ path: `screenshots/poster-${i + 1}-${name}.png` })
}
console.log(JSON.stringify({ errors }))
await browser.close()
