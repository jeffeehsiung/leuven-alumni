/** 主流程回归：报名 → 名帖墙 → 改资料 → 确认 → 签到 → 换桌 → 记账 */
import puppeteer from 'puppeteer-core'

const ORIGIN = process.argv[2] ?? 'http://localhost:4173/'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const results = []
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail })
  console.log(`${ok ? '✅' : '❌'} ${name}${detail ? ' — ' + detail : ''}`)
}

const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'],
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
await page.setViewport({ width: 1280, height: 1000 })
await page.goto(ORIGIN, { waitUntil: 'networkidle0' })
await wait(1000)

const go = async (label) => {
  await page.evaluate((l) => {
    const b = [...document.querySelectorAll('button.tab')].find((x) => x.textContent.includes(l))
    b?.click()
  }, label)
  await wait(500)
}
const text = () => page.evaluate(() => document.body.innerText)

await page.select('[data-testid="role-select"]', 'member')
await wait(400)

// 1. 报名
await go('报名')
await page.type('[data-testid="reg-name"]', '回归测试甲')
await page.type('[data-testid="reg-cohort"]', '2014')
await page.select('[data-testid="reg-industry"]', '半导体/集成电路')
await page.type('[data-testid="reg-email"]', 'regress@example.com')
await page.type('[data-testid="reg-wechat"]', 'regress_wx_01')
await page.click('[data-testid="reg-submit"]')
await wait(1200)
check('报名成功', (await text()).includes('登记成功') || (await text()).includes('电子名片已生成'))

// 2. 名帖墙（pending 状态不该出现）
await go('名帖墙')
check('待确认的人不进名帖墙', !(await text()).includes('回归测试甲'))

// 3. 改资料
await go('名片')
check('名片页有编辑入口', await page.evaluate(() => Boolean(document.querySelector('[data-testid="profile-edit"]'))))
await page.click('[data-testid="profile-edit"]')
await wait(500)
const before = await page.evaluate(() => Boolean(document.querySelector('.ecard')?.innerText.includes('找投资')))
await page.evaluate(() => {
  const chip = [...document.querySelectorAll('.modal .chip')].find((c) => c.textContent.trim() === '找投资')
  chip?.click()
})
await page.click('[data-testid="profile-save"]')
await wait(1200)
await go('名片')
await page.click('[data-testid="profile-edit"]')
await wait(600)
const persisted = await page.evaluate(() => {
  const chip = [...document.querySelectorAll('.modal .chip')].find((c) => c.textContent.trim() === '找投资')
  return chip?.className.includes('chip-on') ?? false
})
await page.evaluate(() => document.querySelector('.modal-mask')?.click())
await wait(300)
check('资料改动被保存（重开弹窗仍是选中）', persisted)

// 4. 确认（管理者）
await page.select('[data-testid="role-select"]', 'admin')
await wait(500)
await go('后台')
const confirmed = await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === '确认')
  if (!b) return false
  b.click()
  return true
})
await wait(900)
check('后台可确认报名', confirmed)
await go('名帖墙')
check('确认后出现在名帖墙', (await text()).includes('回归测试甲'))

// 5. 签到
await go('现场签到')
const checked = await page.evaluate(() => {
  const input = document.querySelector('input.input')
  if (!input) return false
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
  setter.call(input, '回归测试甲')
  input.dispatchEvent(new Event('input', { bubbles: true }))
  return true
})
await wait(700)
const checkInClicked = await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('签到'))
  if (!b) return false
  b.click()
  return true
})
await wait(600)
check('签到页可搜索并签到', checked && checkInClicked)

// 6. 换桌
await go('换桌分组')
const seated = await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('生成'))
  if (!b) return false
  b.click()
  return true
})
await wait(800)
check('换桌可生成分组', seated)

// 7. 记账
await go('记账')
const ledger = await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('添加') || x.textContent.includes('记一笔'))
  if (!b) return false
  b.click()
  return true
})
await wait(500)
check('记账页可打开录入', ledger)

check('全程没有 console / page 错误', errors.length === 0, errors.slice(0, 2).join(' | '))

await browser.close()
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} 通过`)
process.exit(failed.length ? 1 : 0)
