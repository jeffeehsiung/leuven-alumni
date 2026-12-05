import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'],
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await page.setViewport({ width: 1280, height: 1000, deviceScaleFactor: 2 })
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle0' })
await wait(900)

await page.evaluate(() => {
  const t = [...document.querySelectorAll('button.tab')].find((b) => b.textContent.includes('名片'))
  t?.click()
})
await wait(800)
const before = await page.evaluate(() => document.body.innerText.match(/找[^\n]{0,12}/g)?.slice(0, 3))
await page.click('[data-testid="profile-edit"]')
await wait(600)
// 切换一个需求类型
const picked = await page.evaluate(() => {
  const chip = [...document.querySelectorAll('.modal .chip')].find((c) => c.textContent.trim() === '找投资')
  chip?.click()
  return chip?.textContent
})
// 改关键词（第二个 input）
const inputs = await page.$$('.modal input.input')
await inputs[1].click({ clickCount: 3 })
await page.keyboard.type('测试关键词')
await page.screenshot({ path: 'screenshots/v20-edit-profile.png' })
await page.click('[data-testid="profile-save"]')
await wait(1500)
const after = await page.evaluate(() => ({
  card: document.querySelector('.ecard')?.innerText.replace(/\s+/g, ' ').slice(0, 140),
  empty: !document.querySelector('.ecard'),
}))
console.log(JSON.stringify({ picked, after, errors }))
await browser.close()
