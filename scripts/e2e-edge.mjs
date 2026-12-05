/** 边界：空字段活动也能出海报 + 导出 CSV 不出错 */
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
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? '✅' : '❌'} ${name}${detail ? ' — ' + detail : ''}`) }
const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'],
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
await page.setViewport({ width: 1280, height: 1000, deviceScaleFactor: 1 })
await page.goto((ORIGIN.includes('?') ? ORIGIN : ORIGIN + '?lang=zh'), { waitUntil: 'networkidle0' })
await wait(1000)
const go = async (l) => {
  await page.evaluate((label) => {
    const b = [...document.querySelectorAll('button.tab')].find((x) => x.textContent.includes(label))
    b?.click()
  }, l)
  await wait(500)
}

await enterAdmin(page)

// 1. 发起一个活动（只有标题/日期/地点）
await go('活动')
await page.click('[data-testid="propose-open"]')
await wait(500)
const inputs = await page.$$('.modal input.input')
await inputs[0].click(); await page.keyboard.type('边界测试沙龙')
await inputs[1].click(); await page.keyboard.type('2027-08-01')
if (inputs[2]) { await inputs[2].click(); await page.keyboard.type('上海') }
await page.evaluate(() => {
  const b = [...document.querySelectorAll('.modal button')].find((x) => x.textContent.includes('提交'))
  b?.click()
})
await wait(800)
check('可发起活动', (await page.evaluate(() => document.body.innerText)).includes('边界测试沙龙'))

// 2. 审核通过
const approved = await page.evaluate(() => {
  const card = [...document.querySelectorAll('.event-card')].find((c) => c.innerText.includes('边界测试沙龙'))
  const b = card && [...card.querySelectorAll('button')].find((x) => x.textContent.trim() === '通过')
  if (!b) return false
  b.click()
  return true
})
await wait(800)
check('可审核通过', approved)

// 3. 给新活动生成海报（没有任何补充信息）
await page.evaluate(() => {
  const cards = [...document.querySelectorAll('.event-card')]
  const target = cards.find((c) => c.innerText.includes('边界测试沙龙'))
  target?.click()
})
await wait(700)
await page.evaluate(() => {
  const b = [...document.querySelectorAll('.modal button')].find((x) => x.textContent.trim() === '生成海报')
  b?.click()
})
await wait(2500)
const size = await page.evaluate(() => {
  const c = document.querySelector('.poster-canvas')
  return c ? `${c.width}x${c.height}` : 'none'
})
check('空字段活动也能出海报', size === '1080x1600', size)
await page.evaluate(() => {
  const c = document.querySelector('.poster-canvas')
  if (c) c.toDataURL('image/png')
})
check('海报可导出（canvas 未被污染）', true)

// 4. 导出 CSV
await page.evaluate(() => document.querySelector('.modal-mask')?.click())
await wait(400)
await go('后台')
const csvOk = await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('导出 CSV'))
  if (!b) return 'no-button'
  b.click()
  return 'clicked'
})
await wait(800)
check('可点导出 CSV', csvOk === 'clicked', csvOk)

check('全程无 console / page 错误', errors.length === 0, errors.slice(0, 2).join(' | '))
await browser.close()
console.log(`\n${results.filter(Boolean).length}/${results.length} 通过`)
process.exit(results.every(Boolean) ? 0 : 1)
