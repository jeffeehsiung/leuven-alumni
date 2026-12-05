import puppeteer from 'puppeteer-core'
const EXEC = '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'
const URL = 'http://localhost:4173/'
const errors = []
const browser = await puppeteer.launch({ executablePath: EXEC, headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'] })
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 2 })
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()) })

async function tab(label) {
  const ok = await page.evaluate((t) => {
    const b = [...document.querySelectorAll('button.tab')].find((x) => x.textContent.includes(t))
    if (!b) return false
    b.click(); return true
  }, label)
  if (!ok) throw new Error('tab missing: ' + label)
  await new Promise((r) => setTimeout(r, 500))
}

await page.goto(URL, { waitUntil: 'networkidle0' })
await page.screenshot({ path: 'screenshots/10-dashboard-v2.png' })

await tab('建议区')
await page.screenshot({ path: 'screenshots/11-feedback.png' })

await tab('报名')
await page.evaluate(() => {
  const el = document.querySelector('.contrib-box')
  el?.scrollIntoView({ block: 'center' })
})
await new Promise((r) => setTimeout(r, 300))
await page.screenshot({ path: 'screenshots/12-contrib.png' })

await tab('名帖墙')
await new Promise((r) => setTimeout(r, 300))
await page.evaluate(() => document.querySelector('.person-card')?.click())
await new Promise((r) => setTimeout(r, 400))
await page.screenshot({ path: 'screenshots/13-card-detail.png' })

const stats = await page.evaluate(() => ({
  tabs: [...document.querySelectorAll('button.tab')].map((b) => b.textContent.trim()),
  voteButtons: document.querySelectorAll('.vote-btn').length,
}))
console.log(JSON.stringify({ stats, errors }, null, 2))
await browser.close()
