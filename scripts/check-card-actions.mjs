import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
for (const [url, label] of [
  ['http://localhost:4173/?lang=en', '本地（有报名数据）'],
  ['http://localhost:4173/?lang=en&event=2027-shanghai', '本地（切活动）'],
]) {
  const page = await browser.newPage()
  await page.setCacheEnabled(false)
  await page.setViewport({ width: 1280, height: 900 })
  await page.goto(url, { waitUntil: 'networkidle0' })
  await wait(1600)
  await page.evaluate(() => { [...document.querySelectorAll('button.tab')].find(x=>x.textContent.includes('E-Card'))?.click() })
  await wait(800)
  console.log(label, '→ 按钮:', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.card-actions button')].map(b=>b.textContent.trim()).slice(0,3))))
  await page.close()
}
await browser.close()
