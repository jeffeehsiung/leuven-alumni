import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'],
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await page.setViewport({ width: 1280, height: 1100, deviceScaleFactor: 2 })
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle0' })
await wait(900)
await page.select('[data-testid="role-select"]', 'admin')
await wait(500)
await page.evaluate(() => { const t=[...document.querySelectorAll('button.tab')].find(b=>b.textContent.includes('后台')); t?.click() })
await wait(800)
// 先导入 3 人（都没微信号）
await page.evaluate(() => {
  const el = document.querySelector('[data-testid="roster-text"]')
  const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set
  setter.call(el, '张伟 2012 半导体 华虹\n李雷 2015 生物医药 某资本\n韩梅梅 2012 微电子')
  el.dispatchEvent(new Event('input', { bubbles: true }))
})
await page.click('[data-testid="roster-parse"]')
await wait(300)
await page.click('[data-testid="roster-import"]')
await wait(600)
const before = await page.evaluate(() => [...document.querySelectorAll('.card-head .muted, .section-head .muted')].map(n=>n.textContent).find(t=>t?.includes('缺微信号')))
// 补一个
await page.type('.table input.input-sm', 'zhangwei88')
await page.evaluate(() => {
  const b = [...document.querySelectorAll('.table button')].find(x => x.textContent.trim() === '保存')
  b?.click()
})
await wait(600)
const after = await page.evaluate(() => document.body.innerText.match(/缺微信号 \d+ 人/)?.[0])
await page.screenshot({ path: 'screenshots/v22-health.png' })
console.log(JSON.stringify({ before, after, errors }))
await browser.close()
