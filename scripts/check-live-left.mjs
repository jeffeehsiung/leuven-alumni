import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
await page.goto('https://jeffeehsiung.github.io/leuven-alumni/?lang=en', { waitUntil: 'networkidle0' })
await wait(2200)
for (const label of ['Register', 'Request Board', 'Insights', 'Feedback']) {
  await page.evaluate((l) => {
    const b = [...document.querySelectorAll('button.tab')].find(x => x.textContent.replace(/[^\w\s]/g,'').trim() === l)
    b?.click()
  }, label)
  await wait(500)
  const left = await page.evaluate(() => {
    const main = document.querySelector('.main')
    const ui = [...main.querySelectorAll('.field-label, .field-hint, .hint, option, .chip, .btn, .tag, .stat-label')]
    return [...new Set(ui.map(el => el.textContent.trim()).filter(s => /[\u4e00-\u9fa5]/.test(s)))]
  })
  console.log(label + ':', JSON.stringify(left))
}
await browser.close()
