import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'],
})
const page = await browser.newPage()
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 2 })
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle0' })
await wait(800)
const tab = async (label) => {
  await page.evaluate((l) => {
    const b = [...document.querySelectorAll('button.tab')].find((x) => x.textContent.includes(l))
    b?.click()
  }, label)
  await wait(600)
}

// 财务视角：记账
await page.select('[data-testid="role-select"]', 'finance'); await wait(500)
await tab('记账')
await page.type('[data-testid="ledger-amount"]', '1200')
await page.click('[data-testid="ledger-submit"]')
await wait(400)
await page.type('[data-testid="ledger-amount"]', '3800')
await page.click('[data-testid="ledger-submit"]')
await wait(500)
await page.screenshot({ path: 'screenshots/v3-ledger.png' })

// 校友：发起活动
await page.select('[data-testid="role-select"]', 'member'); await wait(500)
await tab('活动')
await page.click('[data-testid="propose-open"]')
await wait(500)
await page.type('[data-testid="propose-title"]', 'AI 产品经理闭门会')
await page.screenshot({ path: 'screenshots/v3-propose.png' })
await page.evaluate(() => document.querySelector('.modal-mask')?.click())
await wait(400)

// 报名页容量条
await tab('报名')
await page.evaluate(() => {
  const el = document.querySelector('.capacity-bar')
  el?.scrollIntoView({ block: 'center' })
})
await wait(300)
await page.screenshot({ path: 'screenshots/v3-capacity.png' })
console.log('ok')
await browser.close()
