import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
const errors = []
const writes = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('request', (r) => { if (r.url().includes('/api/') && r.method() !== 'GET' && r.method() !== 'OPTIONS') writes.push(`${r.method()} ${r.url().split('/api/')[1].split('?')[0]}`) })
await page.setViewport({ width: 1280, height: 1000, deviceScaleFactor: 2 })
await page.goto('https://jeffeehsiung.github.io/leuven-alumni/', { waitUntil: 'networkidle0' })
await wait(2000)

await page.select('[data-testid="role-select"]', 'admin')
await wait(600)
const gate = await page.evaluate(() => Boolean(document.querySelector('[data-testid="admin-passcode"]')))
console.log('切管理者是否弹口令:', gate)

await page.type('[data-testid="admin-passcode"]', 'kuleuven')
await page.click('[data-testid="admin-passcode-ok"]')
await wait(1200)
const roleNow = await page.evaluate(() => document.querySelector('[data-testid="role-select"]')?.value)
console.log('口令后角色:', roleNow)

// 触发一次写：后台改活动名称
await page.evaluate(() => { const b=[...document.querySelectorAll('button.tab')].find(x=>x.textContent.includes('后台')); b?.click() })
await wait(900)
await page.evaluate(() => {
  const input = document.querySelector('.pad input.input')
  if (!input) return
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
  setter.call(input, input.value + '·')
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('blur', { bubbles: true }))
})
await wait(2000)
console.log('写请求:', JSON.stringify(writes))
console.log('错误:', errors.slice(0, 2))
await page.screenshot({ path: 'screenshots/v26-live-auth.png' })
await browser.close()
