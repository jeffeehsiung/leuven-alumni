import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
for (const [w, h, label] of [[390, 844, '手机'], [1280, 900, '笔电'], [1920, 1080, '桌面']]) {
  const page = await browser.newPage()
  const errs = []
  page.on('pageerror', (e) => errs.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 120)) })
  await page.setCacheEnabled(false)
  await page.setViewport({ width: w, height: h })
  await page.goto('http://localhost:4173/?lang=en', { waitUntil: 'networkidle0' })
  await wait(1200)
  await page.select('[data-testid="role-select"]', 'admin')
  await wait(400)
  const gate = await page.$('[data-testid="admin-passcode"]')
  if (gate) { await page.type('[data-testid="admin-passcode"]', 'kuleuven'); await page.click('[data-testid="admin-passcode-ok"]'); await wait(900) }
  await page.evaluate(() => { [...document.querySelectorAll('button.tab')].find(x=>x.textContent.includes('Events'))?.click() })
  await wait(600)
  const cards = await page.evaluate(() => document.querySelectorAll('.event-card, .event').length)
  await page.evaluate(() => { document.querySelector('.event-card, .event')?.click() })
  await wait(600)
  const hasPoster = await page.evaluate(() => Boolean([...document.querySelectorAll('.modal button')].find(x=>/poster|海报/i.test(x.textContent))))
  if (hasPoster) {
    await page.evaluate(() => { [...document.querySelectorAll('.modal button')].find(x=>/poster|海报/i.test(x.textContent))?.click() })
    await wait(2200)
  }
  const canvas = await page.evaluate(() => { const c = document.querySelector('.poster-canvas'); return c ? `${c.width}x${c.height}` : 'none' })
  console.log(`${label} ${w}px: 卡片${cards} 有海报按钮=${hasPoster} 画布=${canvas} 错误=${JSON.stringify(errs.slice(0,2))}`)
  await page.close()
}
await browser.close()
