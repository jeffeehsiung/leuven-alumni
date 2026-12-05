import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
await page.setCacheEnabled(false)
await page.setViewport({ width: 1280, height: 1200 })
await page.goto('http://localhost:4173/?lang=en', { waitUntil: 'networkidle0' })
await wait(1200)
const tabs = await page.evaluate(() => [...document.querySelectorAll('button.tab')].map(b => b.textContent.replace(/[^\w\s]/g,'').trim()))
for (const label of tabs) {
  await page.evaluate((l) => {
    const b = [...document.querySelectorAll('button.tab')].find(x => x.textContent.replace(/[^\w\s]/g,'').trim() === l)
    b?.click()
  }, label)
  await wait(450)
  const left = await page.evaluate(() => {
    const main = document.querySelector('.main')
    const text = main.innerText.split('\n').map(s => s.trim()).filter(Boolean)
    const chinese = text.filter(s => /[\u4e00-\u9fa5]/.test(s))
    return chinese.slice(0, 6)
  })
  console.log(label + ':', JSON.stringify(left))
}
await browser.close()
