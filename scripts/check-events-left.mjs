import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
await page.goto('https://jeffeehsiung.github.io/leuven-alumni/?lang=en', { waitUntil: 'networkidle0' })
await wait(2200)
await page.evaluate(() => { const b=[...document.querySelectorAll('button.tab')].find(x=>x.textContent.includes('Events')); b?.click() })
await wait(700)
const left = await page.evaluate(() => {
  const ui = [...document.querySelectorAll('.main .field-label, .main .field-hint, .main .hint, .main option, .main .chip, .main .btn, .main .section-title, .main .stat-label, .main .empty, .main .tag, .main .tab')]
  return [...new Set(ui.map(el => el.textContent.trim()).filter(s => /[\u4e00-\u9fa5]/.test(s)))]
})
console.log(JSON.stringify(left))
await browser.close()
