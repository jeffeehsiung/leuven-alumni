import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new', args: ['--no-sandbox'],
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await page.setViewport({ width: 1280, height: 1000 })
await page.goto('https://jeffeehsiung.github.io/leuven-alumni/', { waitUntil: 'networkidle0' })
await wait(1800)
const roles = await page.evaluate(() =>
  [...document.querySelectorAll('[data-testid="role-select"] option')].map((o) => o.textContent),
)
console.log('角色选项:', JSON.stringify(roles))
await page.select('[data-testid="role-select"]', 'admin')
await wait(600)
await page.evaluate(() => { const t=[...document.querySelectorAll('button.tab')].find(b=>b.textContent.includes('后台')); t?.click() })
await wait(900)
await page.evaluate(() => {
  const el = document.querySelector('[data-testid="roster-text"]')
  const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set
  setter.call(el, '张伟 2012 半导体 华虹 wx:zhangwei88\n李雷-2015-生物医药 微信：lilei_2015')
  el.dispatchEvent(new Event('input', { bubbles: true }))
})
await wait(200)
await page.click('[data-testid="roster-parse"]')
await wait(500)
const rows = await page.evaluate(() =>
  [...document.querySelectorAll('table tbody tr')].slice(0, 2).map((r) => [...r.children].map((c) => c.textContent.trim()).slice(0, 5).join(' | ')),
)
console.log('解析:', JSON.stringify(rows, null, 0))
await browser.close()
console.log(JSON.stringify({ errors }))
