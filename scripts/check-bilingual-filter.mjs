/** 验证：英文模式下，按行业/需求筛选仍能命中中文存储的人 */
import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
await page.setViewport({ width: 1280, height: 1000 })
await page.goto('http://localhost:4173/?lang=en', { waitUntil: 'networkidle0' })
await wait(1200)
await page.evaluate(() => {
  const b = [...document.querySelectorAll('button.tab')].find((x) => x.textContent.includes('Network List'))
  b?.click()
})
await wait(700)

const count = () => page.evaluate(() => document.querySelectorAll('.person-card, .wall-card, [data-person]').length || document.querySelectorAll('.card-grid > *').length)

const before = await count()
// 选择「Semiconductors」这个英文选项（value 仍是中文常量）
const options = await page.evaluate(() => {
  const selects = [...document.querySelectorAll('select')]
  const target = selects.find((s) => [...s.options].some((o) => o.value === '半导体/集成电路'))
  return target ? [...target.options].map((o) => ({ text: o.textContent.trim(), value: o.value })).slice(0, 4) : []
})
// 找到包含行业选项的那个下拉（value 仍是中文常量）
const index = await page.evaluate(() => {
  const selects = [...document.querySelectorAll('select')]
  return selects.findIndex((s) => [...s.options].some((o) => o.value === '半导体/集成电路'))
})
await page.evaluate((i) => {
  const select = document.querySelectorAll('select')[i]
  const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set
  setter.call(select, '半导体/集成电路')
  select.dispatchEvent(new Event('change', { bubbles: true }))
}, index)
await wait(600)
const after = await count()
console.log('行业下拉（英文显示 / 中文值）:', JSON.stringify(options))
console.log(`筛选前 ${before} 人 → 选 Semiconductors 后 ${after} 人`)
const names = await page.evaluate(() => [...document.querySelectorAll('.main')][0]?.innerText.includes('陈思远'))
console.log('结果里含中文名用户:', names)
await browser.close()
