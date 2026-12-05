import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'],
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

await page.goto('http://localhost:5273/', { waitUntil: 'networkidle0' })
await wait(1000)

// 切到管理者才有「后台」
await page.select('[data-testid="role-select"]', 'admin')
await wait(600)
await page.evaluate(() => {
  const tab = [...document.querySelectorAll('button.tab')].find((b) => b.textContent.includes('后台'))
  tab?.click()
})
await wait(800)

const clicked = await page.evaluate(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '恢复演示数据')
  btn?.click()
  return Boolean(btn)
})
await wait(3000)

console.log(JSON.stringify({ clicked, errors }, null, 2))
await browser.close()
