import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'],
})
const page = await browser.newPage()
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await page.setViewport({ width: 1440, height: 1050, deviceScaleFactor: 2 })
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle0' })
await wait(900)

const tab = async (label) => {
  await page.evaluate((l) => {
    const b = [...document.querySelectorAll('button.tab')].find((x) => x.textContent.includes(l))
    b?.click()
  }, label)
  await wait(600)
}

// 会员：先报名，制造一条待确认
await page.select('[data-testid="role-select"]', 'member'); await wait(500)
await tab('报名')
await page.type('[data-testid="reg-name"]', '林可')
await page.type('[data-testid="reg-cohort"]', '2016')
await page.select('[data-testid="reg-industry"]', '生物医药/医疗')
await page.type('[data-testid="reg-company"]', '某生物科技')
await page.click('[data-testid="reg-submit"]')
await wait(900)
await page.screenshot({ path: 'screenshots/v2-register-success.png' })

// 活动中心
await tab('活动')
await page.screenshot({ path: 'screenshots/v2-events.png' })

// 往届详情（回顾 + 网盘）
await page.evaluate(() => document.querySelectorAll('.event-card')[1]?.click())
await wait(700)
await page.screenshot({ path: 'screenshots/v2-recap.png' })
await page.evaluate(() => document.querySelector('.modal-mask')?.click())
await wait(400)

// 赞助
await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === '我要赞助')
  b?.click()
})
await wait(600)
await page.screenshot({ path: 'screenshots/v2-sponsor.png' })
await page.evaluate(() => document.querySelector('.modal-mask')?.click())
await wait(400)

// 管理者后台：待确认 + 通知 + 回顾管理
await page.select('[data-testid="role-select"]', 'admin'); await wait(500)
await tab('后台')
await page.screenshot({ path: 'screenshots/v2-admin-queue.png' })

// 财务视角
await page.select('[data-testid="role-select"]', 'finance'); await wait(500)
await tab('后台')
await page.screenshot({ path: 'screenshots/v2-finance.png' })

console.log('shots ok')
await browser.close()
