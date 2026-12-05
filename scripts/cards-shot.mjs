import puppeteer from 'puppeteer-core'
const EXEC = '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'
const errors = []
const browser = await puppeteer.launch({ executablePath: EXEC, headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'] })
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 1100, deviceScaleFactor: 2 })
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()) })
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle0' })
await page.evaluate(() => {
  const b = [...document.querySelectorAll('button.tab')].find((x) => x.textContent.includes('电子名片'))
  b?.click()
})
await new Promise((r) => setTimeout(r, 600))
await page.screenshot({ path: 'screenshots/15-cards.png' })

// 打开第一张推荐名片
await page.evaluate(() => document.querySelector('.match-row')?.click())
await new Promise((r) => setTimeout(r, 500))
await page.screenshot({ path: 'screenshots/16-card-modal.png' })

// 面对面模式
await page.evaluate(() => {
  const btn = [...document.querySelectorAll('.modal button')].find((b) => b.textContent.trim() === '面对面')
  btn?.click()
})
await new Promise((r) => setTimeout(r, 500))
await page.screenshot({ path: 'screenshots/17-face-to-face.png' })

const facts = await page.evaluate(() => ({
  matchRows: document.querySelectorAll('.match-row').length,
  cardName: document.querySelector('.ecard-name')?.textContent,
  reasons: [...document.querySelectorAll('.match-tags .tag')].slice(0, 6).map((t) => t.textContent),
}))
console.log(JSON.stringify({ facts, errors }, null, 2))
await browser.close()
