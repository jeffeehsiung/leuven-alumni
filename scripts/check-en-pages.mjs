import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
await page.setViewport({ width: 1280, height: 1000 })
await page.goto('http://localhost:4173/?lang=en', { waitUntil: 'networkidle0' })
await wait(1200)
const tabs = await page.evaluate(() => [...document.querySelectorAll('button.tab')].map((b) => b.textContent.replace(/[◎◈＋▦▤≡◔✎✓⇄¥⚙]/g, '').trim()))
console.log('tabs:', tabs.join(' | '))
for (const label of tabs.slice(0, 6)) {
  await page.evaluate((l) => {
    const b = [...document.querySelectorAll('button.tab')].find((x) => x.textContent.includes(l))
    b?.click()
  }, label)
  await wait(500)
  const heading = await page.evaluate(() => document.querySelector('.main h1, .main h2, .main .section-title')?.textContent?.trim() ?? '')
  const cnLeft = await page.evaluate(() => {
    const text = document.querySelector('.main')?.innerText ?? ''
    const matches = text.match(/[\u4e00-\u9fa5]{2,}/g) ?? []
    return [...new Set(matches)].slice(0, 6)
  })
  console.log(`${label}: h=${heading} | 仍中文片段=${JSON.stringify(cnLeft)}`)
}
console.log('errors:', errors.slice(0, 2))
await page.screenshot({ path: 'screenshots/v30-en-dashboard.png' })
await browser.close()
