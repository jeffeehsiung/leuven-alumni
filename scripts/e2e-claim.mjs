/** 认领流程：导入占位 → 首页提示 → 搜索 → 认领 → 补微信号 */
import puppeteer from 'puppeteer-core'

async function enterAdmin(page) {
  await page.select('[data-testid="role-select"]', 'admin')
  await new Promise((r) => setTimeout(r, 400))
  const gate = await page.$('[data-testid="admin-passcode"]')
  if (gate) {
    await page.type('[data-testid="admin-passcode"]', process.env.ADMIN_PASSCODE ?? 'kuleuven')
    await page.click('[data-testid="admin-passcode-ok"]')
  }
  // 口令校验是异步的，等角色真的切过去
  for (let i = 0; i < 30; i += 1) {
    const role = await page.evaluate(() => document.querySelector('[data-testid="role-select"]')?.value)
    if (role === 'admin') return
    await new Promise((r) => setTimeout(r, 100))
  }
  throw new Error('切管理员视角失败（口令没通过？）')
}

const ORIGIN = process.argv[2] ?? 'http://localhost:4173/'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
// 每次跑用不同的名字，避免上一轮已认领的行影响断言
const stamp = String(Date.now()).slice(-5)
const POOL = '甲乙丙丁戊己庚辛'
const NAME = `认领${POOL[Number(stamp) % POOL.length]}`
const results = []
const check = (n, ok, d = '') => { results.push(ok); console.log(`${ok ? '✅' : '❌'} ${n}${d ? ' — ' + d : ''}`) }
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'] })
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
await page.setViewport({ width: 1280, height: 1000, deviceScaleFactor: 2 })
await page.goto((ORIGIN.includes('?') ? ORIGIN : ORIGIN + '?lang=zh'), { waitUntil: 'networkidle0' })
await wait(1000)

await enterAdmin(page)
await page.evaluate(() => { const b=[...document.querySelectorAll('button.tab')].find(x=>x.textContent.includes('后台')); b?.click() })
await page.waitForSelector('[data-testid="roster-text"]', { timeout: 8000 })
await page.evaluate((text) => {
  const el = document.querySelector('[data-testid="roster-text"]')
  const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set
  setter.call(el, text)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}, `${NAME} 2014 半导体 华虹 wx:claim_${stamp}\n认领乙 2016 金融 某基金 wx:claim_b_${stamp}`)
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
await page.type('[data-testid="claim-search"]', `claim_${stamp}`)
await wait(500)
const hits = await page.evaluate(() => [...document.querySelectorAll('.lookup-hit')].map((n) => n.innerText.replace(/\s+/g, ' ')))
check('搜到自己的占位行', hits.length === 1 && hits[0].includes(NAME), JSON.stringify(hits))

await page.evaluate(() => document.querySelector('.lookup-hit')?.click())
await wait(500)
await page.type('[data-testid="claim-wechat"]', `claimed_${stamp}`)
await page.screenshot({ path: 'screenshots/v24-claim.png' })
await page.click('[data-testid="claim-save"]')
await wait(400)
check('认领成功', (await page.evaluate(() => document.body.innerText)).includes('资料已认领'))

await wait(1200)
const banner2 = await page.evaluate(() => document.querySelector('.claim-banner')?.innerText.replace(/\s+/g, ' ') ?? '')
const num1 = Number((banner?.match(/其中 (\d+) 位/) ?? [])[1] ?? -1)
const num2 = Number((banner2.match(/其中 (\d+) 位/) ?? [])[1] ?? -2)
check('提示里的未认领数减少', num2 === num1 - 1, `${num1} → ${num2}`)

check('全程无 console / page 错误', errors.length === 0, errors.slice(0, 2).join(' | '))
await browser.close()
console.log(`\n${results.filter(Boolean).length}/${results.length} 通过`)
process.exit(results.every(Boolean) ? 0 : 1)
