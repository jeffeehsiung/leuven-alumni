import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
await page.setCacheEnabled(false)
await page.setViewport({ width: 1280, height: 1200 })
await page.goto('http://localhost:4173/?lang=en', { waitUntil: 'networkidle0' })
await wait(1200)
await page.evaluate(() => { const b=[...document.querySelectorAll('button.tab')].find(x=>x.textContent.includes('Register')); b?.click() })
await wait(700)
const data = await page.evaluate(() => {
  const main = document.querySelector('.main')
  return {
    placeholders: [...main.querySelectorAll('input,textarea')].map(i => i.placeholder).filter(Boolean),
    options: [...main.querySelectorAll('select option')].map(o => o.textContent.trim()),
    values: [...main.querySelectorAll('input')].map(i => i.value).filter(Boolean),
    chips: [...main.querySelectorAll('.chip')].map(c => c.textContent.trim()).slice(0, 20),
    hints: [...main.querySelectorAll('.field-hint, .hint')].map(h => h.textContent.trim()),
  }
})
const cn = (arr) => arr.filter(s => /[\u4e00-\u9fa5]/.test(s))
console.log('占位符中文:', JSON.stringify(cn(data.placeholders)))
console.log('下拉项中文:', JSON.stringify(cn(data.options)))
console.log('输入值中文:', JSON.stringify(cn(data.values)))
console.log('标签中文:', JSON.stringify(cn(data.chips)))
console.log('提示中文:', JSON.stringify(cn(data.hints)))
await browser.close()
