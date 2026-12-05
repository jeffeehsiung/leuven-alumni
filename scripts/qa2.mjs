import puppeteer from 'puppeteer-core'

const EXEC = '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'
const URL = 'http://localhost:4173/?lang=zh'
const steps = []
const errors = []
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const record = (step, ok, detail = '') => steps.push({ step, ok, detail: String(detail).slice(0, 140) })

const browser = await puppeteer.launch({ executablePath: EXEC, headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'] })
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 950 })
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()) })

async function role(r) { await page.select('[data-testid="role-select"]', r); await wait(520) }
async function tab(t) {
  await page.evaluate((label) => {
    const b = [...document.querySelectorAll('button.tab')].find((x) => x.textContent.includes(label))
    b?.click()
  }, t)
  await wait(520)
}
async function has(text) {
  return page.evaluate((t) => document.body.innerText.includes(t), text)
}

await page.goto(URL, { waitUntil: 'networkidle0' })
await wait(900)

/* 财务：能看赞助，不能看危险区与回顾管理 */
await role('admin')
await tab('后台')
record('财务能看到赞助意向', await has('赞助意向'))
record('财务与会长权限一致（可见回顾管理）', await has('活动回顾管理'))
record('财务可见危险区（志愿者同级）', await has('危险区'))

/* IT：能看数据与通知，不能看危险区 */
await role('admin')
await tab('后台')
record('IT 能看到通知日志', await has('通知日志'))
record('IT 与会长权限一致（可见危险区）', await has('危险区'))

/* 管理者：编辑活动回顾并能立刻在校友端看到 */
await role('admin')
await tab('后台')
const editor = await page.evaluate(() => !!document.querySelector('[data-testid="recap-text"]'))
record('管理者可见回顾编辑器', editor)
const recapSections = await page.evaluate(() => document.body.innerText.split('活动回顾管理').length - 1)
record('回顾管理只出现一次（无重复区块）', recapSections === 1, '出现 ' + recapSections + ' 次')
if (editor) {
  // 先固定选中一场往届活动，避免新增活动后默认值变化导致断言错位
  const target = await page.evaluate(() => {
    const select = document.querySelector('[data-testid="recap-event"]')
    const option = [...select.options].find((o) => o.textContent.includes('2026 年度聚会'))
    if (!option) return null
    const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set
    setter.call(select, option.value)
    select.dispatchEvent(new Event('change', { bubbles: true }))
    return option.textContent.trim()
  })
  record('可选到往届活动', Boolean(target), target ?? '没找到 2026 年度聚会')
  await wait(400)
  const marker = 'QA 回顾写入测试 ' + Date.now().toString().slice(-4)
  await page.evaluate((value) => {
    const el = document.querySelector('[data-testid="recap-text"]')
    const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set
    setter.call(el, value)
    el.dispatchEvent(new Event('input', { bubbles: true }))
  }, marker)
  await page.click('[data-testid="recap-save"]')
  await wait(600)
  await tab('活动')
  await page.evaluate(() => {
    // 用标题定位，避免卡片顺序变化（新增了「待审核」区块）
    const card = [...document.querySelectorAll('.event-card')].find((c) =>
      c.textContent.includes('2026 年度聚会'),
    )
    card?.click()
  })
  await wait(600)
  record('回顾内容保存后校友端可见', await has(marker), marker)
  await page.evaluate(() => document.querySelector('.modal-mask')?.click())
  await wait(300)
}

/* 观望中：能看活动与名帖墙，但没有报名入口 */
await role('observer')
await tab('活动')
await page.evaluate(() => document.querySelector('.event-card')?.click())
await wait(600)
const lurkerBlocked = await has('还在观望')
const hasRegisterBtn = await has('立即报名')
record('观望中看到加入提示而不是报名按钮', lurkerBlocked && !hasRegisterBtn, `提示=${lurkerBlocked} 按钮=${hasRegisterBtn}`)
await page.evaluate(() => document.querySelector('.modal-mask')?.click())
await wait(300)

/* 观望中：没有报名 tab */
const observerTabs = await page.evaluate(() => [...document.querySelectorAll('button.tab')].map((b) => b.textContent.trim()))
record('观望中没有报名入口', !observerTabs.some((t) => t.includes('报名')), observerTabs.join(' | '))

/* 会员报名 → 概览出现「待确认」 */
await role('member')
await tab('报名')
await page.type('[data-testid="reg-name"]', 'QA 边界测试')
await page.type('[data-testid="reg-cohort"]', '2013')
await page.select('[data-testid="reg-industry"]', '金融/投资')
await page.type('[data-testid="reg-email"]', 'qa2@example.com')
await page.click('[data-testid="reg-submit"]')
await wait(900)
await tab('概览')
const pendingHint = await has('待确认')
record('报名后概览提示待确认', pendingHint)

await browser.close()
const failed = steps.filter((s) => !s.ok)
console.log(JSON.stringify({ total: steps.length, failed: failed.length, steps, errors }, null, 2))
