import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
await page.setViewport({ width: 1280, height: 1000, deviceScaleFactor: 2 })
await page.goto('https://jeffeehsiung.github.io/leuven-alumni/?lang=en', { waitUntil: 'networkidle0' })
await wait(2200)
await page.evaluate(() => { const b=[...document.querySelectorAll('button.tab')].find(x=>x.textContent.includes('Register')); b?.click() })
await wait(800)
const data = await page.evaluate(() => {
  const main = document.querySelector('.main')
  return {
    options: [...main.querySelectorAll('select option')].map(o => o.textContent.trim()),
    hints: [...main.querySelectorAll('.field-hint, .hint')].map(h => h.textContent.trim()),
    chips: [...main.querySelectorAll('.chip')].map(c => c.textContent.trim()),
    values: [...main.querySelectorAll('input')].map(i => i.value).filter(Boolean),
  }
})
const cn = (a) => [...new Set(a.filter(s => /[\u4e00-\u9fa5]/.test(s)))]
console.log('下拉项中文:', JSON.stringify(cn(data.options)))
console.log('提示中文:', JSON.stringify(cn(data.hints)))
console.log('标签中文:', JSON.stringify(cn(data.chips)))
console.log('输入值中文:', JSON.stringify(cn(data.values)))
await page.screenshot({ path: 'screenshots/v35-live-en-final.png' })
await browser.close()
