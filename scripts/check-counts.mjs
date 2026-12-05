import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'] })
const page = await browser.newPage()
await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 2 })
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle0' })
await wait(900)

for (const role of ['member', 'admin']) {
  await page.select('[data-testid="role-select"]', role)
  await wait(500)
  const hero = await page.evaluate(() => document.querySelector('.hero-side')?.innerText.replace(/\s+/g, ' '))
  await page.evaluate(() => { const b=[...document.querySelectorAll('button.tab')].find(x=>x.textContent.includes('报名')); b?.click() })
  await wait(500)
  const bar = await page.evaluate(() => document.querySelector('.capacity-bar')?.innerText.replace(/\s+/g, ' '))
  await page.evaluate(() => { const b=[...document.querySelectorAll('button.tab')].find(x=>x.textContent.includes('概览')); b?.click() })
  await wait(400)
  console.log(`${role} 概览:`, hero, '| 报名条:', bar)
}
await page.select('[data-testid="role-select"]', 'member')
await wait(400)
await page.screenshot({ path: 'screenshots/v28-dashboard-member.png' })
await browser.close()
