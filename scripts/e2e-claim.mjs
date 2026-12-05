/** 认领流程：导入占位 → 首页提示 → 搜索 → 认领 → 补微信号 */
import puppeteer from 'puppeteer-core'
const ORIGIN = process.argv[2] ?? 'http://localhost:4173/'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const results = []
const check = (n, ok, d = '') => { results.push(ok); console.log(`${ok ? '✅' : '❌'} ${n}${d ? ' — ' + d : ''}`) }
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'] })
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
await page.setViewport({ width: 1280, height: 1000, deviceScaleFactor: 2 })
await page.goto(ORIGIN, { waitUntil: 'networkidle0' })
await wait(1000)

await page.select('[data-testid="role-select"]', 'admin')
await wait(400)
await page.evaluate(() => { const b=[...document.querySelectorAll('button.tab')].find(x=>x.textContent.includes('后台')); b?.click() })
await wait(700)
await page.evaluate(() => {
  const el = document.querySelector('[data-testid="roster-text"]')
  const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set
  setter.call(el, '认领甲 2014 半导体 华虹\n认领乙 2016 金融 某基金')
  el.dispatchEvent(new Event('input', { bubbles: true }))
})
await page.click('[data-testid="roster-parse"]')
await wait(300)
await page.click('[data-testid="roster-import"]')
await wait(700)

await page.evaluate(() => { const b=[...document.querySelectorAll('button.tab')].find(x=>x.textContent.includes('概览')); b?.click() })
await wait(600)
const banner = await page.evaluate(() => document.querySelector('.claim-banner')?.innerText.replace(/\s+/g, ' '))
check('首页出现认领提示', Boolean(banner), banner?.slice(0, 40))

await page.click('[data-testid="claim-open"]')
await wait(500)
await page.type('[data-testid="claim-search"]', '认领甲')
await wait(500)
const hits = await page.evaluate(() => [...document.querySelectorAll('.lookup-hit')].map((n) => n.innerText.replace(/\s+/g, ' ')))
check('搜到自己的占位行', hits.length === 1 && hits[0].includes('认领甲'), JSON.stringify(hits))

await page.evaluate(() => document.querySelector('.lookup-hit')?.click())
await wait(500)
await page.type('[data-testid="claim-wechat"]', 'claim_jia_01')
await page.screenshot({ path: 'screenshots/v24-claim.png' })
await page.click('[data-testid="claim-save"]')
await wait(400)
check('认领成功', (await page.evaluate(() => document.body.innerText)).includes('资料已认领'))

await wait(1200)
const banner2 = await page.evaluate(() => document.querySelector('.claim-banner')?.innerText.replace(/\s+/g, ' ') ?? '')
check('提示里的未认领数减少', banner2.includes('1 位还没认领'), banner2.slice(0, 50))

check('全程无 console / page 错误', errors.length === 0, errors.slice(0, 2).join(' | '))
await browser.close()
console.log(`\n${results.filter(Boolean).length}/${results.length} 通过`)
process.exit(results.every(Boolean) ? 0 : 1)
