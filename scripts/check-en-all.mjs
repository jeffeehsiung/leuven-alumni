import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
await page.setCacheEnabled(false)
await page.setViewport({ width: 1280, height: 1100 })
await page.goto('http://localhost:4173/?lang=en', { waitUntil: 'networkidle0' })
await wait(1200)
const tabs = await page.evaluate(() => [...document.querySelectorAll('button.tab')].map(b => b.textContent.replace(/[^\w\s]/g,'').trim()))
const cn = (arr) => [...new Set(arr.filter(s => /[\u4e00-\u9fa5]/.test(s)))].slice(0, 8)
for (const label of tabs) {
  await page.evaluate((l) => {
    const b = [...document.querySelectorAll('button.tab')].find((x) => x.textContent.replace(/[^\w\s]/g,'').trim() === l)
    b?.click()
  }, label)
  await wait(500)
  const data = await page.evaluate(() => {
    const main = document.querySelector('.main')
    return {
      placeholders: [...main.querySelectorAll('input,textarea')].map(i => i.placeholder).filter(Boolean),
      options: [...main.querySelectorAll('select option')].map(o => o.textContent.trim()),
      values: [...main.querySelectorAll('input')].map(i => i.value).filter(Boolean),
      buttons: [...main.querySelectorAll('button')].map(b => b.textContent.trim()).filter(Boolean),
      hints: [...main.querySelectorAll('.field-hint, .hint')].map(h => h.textContent.trim()),
    }
  })
  const issues = {
    ph: cn(data.placeholders), opt: cn(data.options), val: cn(data.values),
    btn: cn(data.buttons), hint: cn(data.hints),
  }
  const total = Object.values(issues).flat().length
  console.log(`${label}: ${total} 处中文`, total ? JSON.stringify(issues) : '')
}
await browser.close()
