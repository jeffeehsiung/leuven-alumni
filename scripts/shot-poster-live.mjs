import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'],
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
await page.setViewport({ width: 1280, height: 1100, deviceScaleFactor: 2 })
await page.goto('https://jeffeehsiung.github.io/leuven-alumni/', { waitUntil: 'networkidle0' })
await new Promise((r) => setTimeout(r, 900))
await page.select('[data-testid="role-select"]', 'admin')
await new Promise((r) => setTimeout(r, 500))
await page.evaluate(() => {
  const t = [...document.querySelectorAll('button.tab')].find((b) => b.textContent.includes('活动'))
  t?.click()
})
await new Promise((r) => setTimeout(r, 700))
await page.evaluate(() => document.querySelectorAll('.event-card')[0]?.click())
await new Promise((r) => setTimeout(r, 800))
const hasBtn = await page.evaluate(() => [...document.querySelectorAll('.modal button')].some((x) => x.textContent.trim() === '生成海报'))
console.log('详情里有生成海报按钮:', hasBtn)
await page.evaluate(() => {
  const b = [...document.querySelectorAll('.modal button')].find((x) => x.textContent.trim() === '生成海报')
  b?.click()
})
await new Promise((r) => setTimeout(r, 3000))
await page.screenshot({ path: 'screenshots/v14-live-poster.png' })
console.log(JSON.stringify({ errors, canvas: await page.evaluate(() => {
  const c = document.querySelector('.poster-canvas')
  return c ? `${c.width}x${c.height}` : 'none'
}) }))
await browser.close()
