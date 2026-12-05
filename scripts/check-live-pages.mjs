import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
await page.setViewport({ width: 1280, height: 1000, deviceScaleFactor: 2 })
await page.goto('https://jeffeehsiung.github.io/leuven-alumni/?lang=en', { waitUntil: 'networkidle0' })
await wait(2200)
const tabs = await page.evaluate(() => [...document.querySelectorAll('button.tab')].map(b => b.textContent.replace(/[^\w\s]/g,'').trim()))
for (const label of tabs) {
  await page.evaluate((l) => {
    const b = [...document.querySelectorAll('button.tab')].find(x => x.textContent.replace(/[^\w\s]/g,'').trim() === l)
    b?.click()
  }, label)
  await wait(450)
  const n = await page.evaluate(() => {
    const main = document.querySelector('.main')
    const ui = [...main.querySelectorAll('.field-label, .field-hint, .hint, option, .chip, .btn, .tab')]
    return ui.map(el => el.textContent.trim()).filter(s => /[\u4e00-\u9fa5]/.test(s)).length
  })
  console.log(`${label}: UI 中文 ${n} 处`)
}
await page.screenshot({ path: 'screenshots/v36-live-en-pages.png' })
await browser.close()
