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
await page.select('[data-testid="role-select"]', 'admin')
await wait(500)
await page.evaluate(() => { const t=[...document.querySelectorAll('button.tab')].find(b=>b.textContent.includes('后台')); t?.click() })
await wait(800)
await page.evaluate(() => {
  const el = document.querySelector('[data-testid="roster-text"]')
  const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set
  setter.call(el, '张伟 2012 半导体 华虹\n李雷-2015-生物医药-某某资本\n12级 韩梅梅 微电子')
  el.dispatchEvent(new Event('input', { bubbles: true }))
})
await wait(200)
await page.click('[data-testid="roster-parse"]')
await wait(400)
await page.click('[data-testid="roster-import"]')
await wait(800)
const imported = await page.evaluate(() => [...document.querySelectorAll('.muted.small')].map(n=>n.textContent).find(t=>t?.includes('新增')))
console.log('导入结果:', imported)

// 报名页检索
await page.evaluate(() => { const t=[...document.querySelectorAll('button.tab')].find(b=>b.textContent.includes('报名')); t?.click() })
await wait(700)
await page.type('[data-testid="reg-lookup"]', '张')
await wait(500)
const hits = await page.evaluate(() => [...document.querySelectorAll('.lookup-hit')].map(n=>n.innerText.replace(/\s+/g,' ')))
console.log('检索结果:', JSON.stringify(hits))
await page.evaluate(() => document.querySelector('.lookup-hit')?.click())
await wait(600)
const filled = await page.evaluate(() => ({
  name: document.querySelector('[data-testid="reg-name"]')?.value,
  cohort: document.querySelector('[data-testid="reg-cohort"]')?.value,
}))
console.log('带出的资料:', JSON.stringify(filled))
await page.screenshot({ path: 'screenshots/v21-directory.png' })
await browser.close()
console.log(JSON.stringify({ errors }))
