import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
await page.goto('https://jeffeehsiung.github.io/leuven-alumni/?lang=en', { waitUntil: 'networkidle0' })
await wait(2200)
await page.evaluate(() => { const b=[...document.querySelectorAll('button.tab')].find(x=>x.textContent.includes('Events')); b?.click() })
await wait(900)
const found = await page.evaluate(() => {
  const out = []
  for (const el of document.querySelectorAll('.main *')) {
    if (el.children.length > 0) continue
    const t = (el.textContent || '').trim()
    if (/[\u4e00-\u9fa5]/.test(t) && t.length < 40) out.push({ cls: el.className, text: t })
  }
  return out.slice(0, 10)
})
console.log(JSON.stringify(found, null, 1))
await browser.close()
