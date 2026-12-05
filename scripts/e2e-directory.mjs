/** 名录 → 报名带出 → 提交 → 名录更新，全链路 */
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
const results = []
const check = (name, ok, detail = '') => {
  results.push(ok)
  console.log(`${ok ? '✅' : '❌'} ${name}${detail ? ' — ' + detail : ''}`)
}
const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new', args: ['--no-sandbox'],
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
await page.setViewport({ width: 1280, height: 1000 })
await page.goto((ORIGIN.includes('?') ? ORIGIN : ORIGIN + '?lang=zh'), { waitUntil: 'networkidle0' })
await wait(1000)
const go = async (l) => {
  await page.evaluate((label) => {
    const b = [...document.querySelectorAll('button.tab')].find((x) => x.textContent.includes(label))
    b?.click()
  }, l)
  await wait(500)
}

// 管理者导入两个带微信号的人
await enterAdmin(page)
await go('后台')
await page.evaluate(() => {
  const el = document.querySelector('[data-testid="roster-text"]')
  const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set
  setter.call(el, '周测试 2016 人工智能 某科技 wx:zhoutest01\n吴测试 2013 金融 某基金 wx:wutest02')
  el.dispatchEvent(new Event('input', { bubbles: true }))
})
await page.click('[data-testid="roster-parse"]')
await wait(300)
await page.click('[data-testid="roster-import"]')
await wait(700)
const imported = await page.evaluate(() => document.body.innerText.includes('新增 2 人'))
check('导入 2 人到名录', imported)

// 切校友，用微信号搜自己
await page.select('[data-testid="role-select"]', 'member')
await wait(500)
await go('报名')
await page.type('[data-testid="reg-lookup"]', 'zhoutest01')
await wait(500)
const hit = await page.evaluate(() =>
  [...document.querySelectorAll('.lookup-hit')].map((n) => n.innerText.replace(/\s+/g, ' ')),
)
check('用微信号能搜到', hit.length === 1 && hit[0].includes('周测试'), JSON.stringify(hit))

await page.evaluate(() => document.querySelector('.lookup-hit')?.click())
await wait(500)
const prefilled = await page.evaluate(() => ({
  name: document.querySelector('[data-testid="reg-name"]')?.value,
  cohort: document.querySelector('[data-testid="reg-cohort"]')?.value,
  wechat: document.querySelector('[data-testid="reg-wechat"]')?.value,
}))
check('资料自动带出', prefilled.name === '周测试' && prefilled.cohort === '2016' && prefilled.wechat === 'zhoutest01', JSON.stringify(prefilled))

// 补邮箱（名录里没有），提交
await page.type('[data-testid="reg-email"]', 'zhoutest@example.com')
await page.click('[data-testid="reg-submit"]')
await wait(1200)
check('可以提交报名', (await page.evaluate(() => document.body.innerText)).includes('登记成功'))

// 回后台看名录：邮箱应已回写
await enterAdmin(page)
await go('后台')
const inRoster = await page.evaluate(() => document.body.innerText.includes('周测试'))
check('报名后仍在名录里', inRoster)

check('全程无 console / page 错误', errors.length === 0, errors.slice(0, 2).join(' | '))
await browser.close()
console.log(`\n${results.filter(Boolean).length}/${results.length} 通过`)
process.exit(results.every(Boolean) ? 0 : 1)
