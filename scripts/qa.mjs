import puppeteer from 'puppeteer-core'

const EXEC = '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'
const URL = process.env.QA_URL ?? 'http://localhost:4173/'
const steps = []
const errors = []

const browser = await puppeteer.launch({ executablePath: EXEC, headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'] })
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 950, deviceScaleFactor: 1 })
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()) })

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
async function clickText(selector, text) {
  const ok = await page.evaluate(({ selector, text }) => {
    const el = [...document.querySelectorAll(selector)].find((n) => n.textContent.trim().includes(text))
    if (!el) return false
    el.click()
    return true
  }, { selector, text })
  await wait(450)
  return ok
}
async function selectRole(role) {
  await page.select('[data-testid="role-select"]', role)
  await wait(500)
}
async function tabs() {
  return page.evaluate(() => [...document.querySelectorAll('button.tab')].map((b) => b.textContent.trim()))
}
function record(step, ok, detail = '') {
  steps.push({ step, ok, detail: String(detail).slice(0, 160) })
}

await page.goto(URL, { waitUntil: 'networkidle0' })
await wait(900)

/* ---------- 1. 角色可见性 ---------- */
const expected = {
  president: 11, admin: 11, it: 11, finance: 11, member: 8, observer: 3, lurker: 2,
}
for (const [role, count] of Object.entries(expected)) {
  await selectRole(role)
  const visible = await tabs()
  record(`角色 ${role} 可见 ${visible.length} 个标签`, visible.length === count, visible.join(' | '))
  // 逐个点击该角色可见的所有 tab
  for (const label of visible) {
    await clickText('button.tab', label)
    const content = await page.evaluate(() => document.querySelector('.main')?.innerText?.length ?? 0)
    if (content < 20) record(`  ${role} · ${label} 页面为空`, false)
  }
}

/* ---------- 2. 报名（含草稿） ---------- */
await selectRole('member')
await clickText('button.tab', '报名')
await page.type('[data-testid="reg-name"]', '测试校友A')
await page.type('[data-testid="reg-cohort"]', '2014')
await page.select('[data-testid="reg-industry"]', '人工智能/数据')
await page.type('[data-testid="reg-email"]', 'qa@example.com')
await page.type('[data-testid="reg-company"]', '测试科技')
await wait(300)

// 切走再回来，验证草稿
await clickText('button.tab', '名帖墙')
await wait(300)
await clickText('button.tab', '报名')
const draftKept = await page.evaluate(() => document.querySelector('[data-testid="reg-name"]')?.value)
record('报名草稿自动保存/恢复', draftKept === '测试校友A', '恢复值=' + draftKept)

await page.click('[data-testid="reg-submit"]')
await wait(900)
const success = await page.evaluate(() => ({
  mark: !!document.querySelector('.success-mark'),
  matches: document.querySelectorAll('.success-match-row').length,
  text: document.querySelector('.success-matches-title')?.textContent ?? '',
}))
record('提交报名成功页', success.mark, JSON.stringify(success))
record('报名后立即出现匹配推荐', success.matches > 0, '匹配 ' + success.matches + ' 人')

// 回归：报名后点「看我的电子名片」，必须显示本人（曾经显示的是第一个人）
await page.evaluate(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('看我的电子名片'))
  btn?.click()
})
await wait(900)
const myCard = await page.evaluate(() => document.querySelector('.ecard-name')?.textContent ?? '')
record('报名后名片默认显示本人', myCard === '测试校友A', '实际显示=' + myCard)

/* ---------- 3. 后台待确认 → 确认 ---------- */
await page.evaluate(() => {
  const tab = [...document.querySelectorAll('button.tab')].find((b) => b.textContent.includes('后台'))
  if (tab) return
})
await selectRole('admin')
await clickText('button.tab', '后台')
const pendingBefore = await page.evaluate(() => document.querySelectorAll('[data-testid="admin-confirm"]').length)
record('后台出现待确认报名', pendingBefore > 0, '待确认 ' + pendingBefore + ' 条')

const wallBefore = await (async () => {
  await clickText('button.tab', '名帖墙')
  return page.evaluate(() => document.querySelectorAll('.person-card').length)
})()

await clickText('button.tab', '后台')
await page.click('[data-testid="admin-confirm"]')
await wait(600)
await clickText('button.tab', '名帖墙')
const wallAfter = await page.evaluate(() => document.querySelectorAll('.person-card').length)
record('确认后进入名帖墙', wallAfter === wallBefore + 1, `${wallBefore} → ${wallAfter}`)

/* ---------- 4. 通知日志 ---------- */
await clickText('button.tab', '后台')
const noticeText = await page.evaluate(() => document.body.innerText.includes('新报名'))
record('后台通知日志记录报名', noticeText)

/* ---------- 5. 活动中心 + 回顾链接 ---------- */
await selectRole('member')
await clickText('button.tab', '活动')
const eventCards = await page.evaluate(() => document.querySelectorAll('.event-card').length)
record('活动中心展示活动卡片', eventCards >= 3, '卡片 ' + eventCards + ' 张')

// 打开往届（第 3 张通常是 2025），检查回顾与网盘
await page.evaluate(() => {
  const cards = [...document.querySelectorAll('.event-card')]
  const past = cards[cards.length - 1]
  past?.click()
})
await wait(600)
const recap = await page.evaluate(() => ({
  hasRecap: !!document.querySelector('.recap-box'),
  netdisk: !!document.querySelector('.recap-links a'),
  code: document.body.innerText.includes('提取码'),
}))
record('往届详情含回顾与百度网盘', recap.hasRecap && recap.netdisk && recap.code, JSON.stringify(recap))

// 填写反馈
await clickText('.modal button', '填写活动反馈')
await wait(500)
await clickText('.modal button', '提交反馈')
await wait(700)
const reviewDone = await page.evaluate(() => document.querySelector('.modal')?.innerText.includes('谢谢你的反馈') ?? false)
record('活动反馈可提交', reviewDone)
await page.keyboard.press('Escape')
await page.evaluate(() => document.querySelector('.modal-mask')?.click())
await wait(400)

/* ---------- 6. 赞助 ---------- */
await clickText('button.tab', '活动')
await clickText('button', '我要赞助')
await wait(500)
await page.type('[data-testid="sponsor-company"]', '测试资本')
await clickText('.modal button', '提交意向')
await wait(700)
const sponsorDone = await page.evaluate(() => document.querySelector('.modal')?.innerText.includes('已收到意向') ?? false)
record('赞助意向可提交', sponsorDone)
await page.evaluate(() => document.querySelector('.modal-mask')?.click())
await wait(300)

/* ---------- 7. 电子名片 ---------- */
await selectRole('member')
await clickText('button.tab', '电子名片')
const card = await page.evaluate(() => ({
  name: document.querySelector('.ecard-name')?.textContent ?? '',
  rows: document.querySelectorAll('.ecard-interest-row').length,
  match: document.querySelectorAll('.match-row').length,
}))
record('电子名片渲染', card.name.length > 0 && card.match > 0, JSON.stringify(card))

/* ---------- 8. 移动端溢出 ---------- */
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true })
await wait(600)
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
record('移动端无横向溢出', overflow <= 0, 'overflow=' + overflow + 'px')

await browser.close()

const failed = steps.filter((s) => !s.ok)
console.log(JSON.stringify({ total: steps.length, failed: failed.length, steps, errors }, null, 2))

/* 追加：角色边界与内容编辑（单独一段，避免影响主流程计数） */
