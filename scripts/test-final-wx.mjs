import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
await page.setViewport({ width: 1280, height: 1200 })
await page.goto('https://jeffeehsiung.github.io/leuven-alumni/', { waitUntil: 'networkidle0' })
await wait(2000)
await page.select('[data-testid="role-select"]', 'member')
await wait(500)
await page.evaluate(() => { const b=[...document.querySelectorAll('button.tab')].find(x=>x.textContent.includes('报名')); b?.click() })
await wait(800)
await page.type('[data-testid="reg-name"]', '终检校友')
await page.type('[data-testid="reg-cohort"]', '2020')
await page.select('[data-testid="reg-industry"]', '人工智能/数据')
await page.type('[data-testid="reg-email"]', 'final@example.com')
// 先不填微信号提交
await page.click('[data-testid="reg-submit"]')
await wait(800)
console.log('缺微信号:', (await page.evaluate(() => document.body.innerText)).match(/请填写微信号[^\n]*/)?.[0] ?? '没有提示')
await page.type('[data-testid="reg-wechat"]', 'final_check_01')
await page.click('[data-testid="reg-submit"]')
for (const t of [1500, 2500, 3500]) {
  await wait(t)
  const body = await page.evaluate(() => document.body.innerText)
  if (body.includes('登记成功')) { console.log(`✅ 报名成功（约 ${t}ms 内）`); break }
}
console.log('409/冲突提示:', (await page.evaluate(() => document.body.innerText)).includes('已被他人更新') ? '有' : '无')
console.log('console 错误:', errors.filter(e => !e.includes('favicon')).slice(0, 2))
await browser.close()
