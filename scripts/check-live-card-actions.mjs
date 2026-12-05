import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
for (const [slug, label] of [['belgian-christmas','有报名者'], ['preview','无人报名']]) {
  const page = await browser.newPage()
  await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 2 })
  await page.goto(`https://jeffeehsiung.github.io/leuven-alumni/?lang=en&event=${slug}`, { waitUntil: 'networkidle0' })
  await wait(2600)
  await page.evaluate(() => { [...document.querySelectorAll('button.tab')].find(x=>x.textContent.includes('E-Card'))?.click() })
  await wait(900)
  console.log(label, '→', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.card-actions button')].map(b=>b.textContent.trim()).slice(0,3))))
  await page.screenshot({ path: `screenshots/v64-card-${slug}.png` })
  await page.close()
}
await browser.close()
