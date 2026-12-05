import puppeteer from 'puppeteer-core'
import { writeFileSync, mkdirSync } from 'node:fs'

const OUT = 'screenshots/sheet'
mkdirSync(OUT, { recursive: true })

const STYLES = [
  ['鲁汶蓝', '学校标准色，默认推荐'],
  ['纸质', '米白细线，正式学术'],
  ['编辑体', '发丝线 + 页码感，讲座沙龙'],
  ['静奢', '米金极细，闭门会'],
  ['深夜蓝', '渐变深蓝，年度聚会'],
  ['节日红', '红金雪花，圣诞年末'],
  ['复古印刷', '做旧纸 + 网点，纪念场'],
  ['网格', '白底网格，技术创业'],
]

const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'],
})
const page = await browser.newPage()
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await page.setViewport({ width: 1280, height: 1100, deviceScaleFactor: 2 })
const ORIGIN = process.env.PHOTO_ORIGIN ?? 'https://jeffeehsiung.github.io/leuven-alumni/'
await page.goto(ORIGIN, { waitUntil: 'networkidle0' })
await wait(900)
await page.select('[data-testid="role-select"]', 'admin')
await wait(500)
await page.evaluate(() => {
  const t = [...document.querySelectorAll('button.tab')].find((b) => b.textContent.includes('活动'))
  t?.click()
})
await wait(700)
await page.evaluate(() => document.querySelectorAll('.event-card')[0]?.click())
await wait(700)
await page.evaluate(() => {
  const b = [...document.querySelectorAll('.modal button')].find((x) => x.textContent.trim() === '生成海报')
  b?.click()
})
await wait(2500)

const files = []
for (const [index, [name]] of STYLES.entries()) {
  await page.evaluate((n) => {
    const b = [...document.querySelectorAll('.poster-controls .chip')].find((x) => x.textContent.trim() === n)
    b?.click()
  }, name)
  await wait(1200)
  const dataUrl = await page.evaluate(() => document.querySelector('.poster-canvas').toDataURL('image/png'))
  const file = `${OUT}/${index + 1}-${name}.png`
  writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'))
  files.push(file)
}

const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>
  @page { size: A3 landscape; margin: 10mm; }
  body { margin:0; padding:36px 40px 28px; background:#f3f1ec; font-family:'Plus Jakarta Sans','PingFang SC',sans-serif; color:#101014; width:1520px; }
  header { display:flex; justify-content:space-between; align-items:flex-end; border-bottom:1.5px solid #101014; padding-bottom:14px; margin-bottom:26px; }
  h1 { margin:0; font-size:34px; letter-spacing:-.03em; }
  .sub { color:#5f5f68; font-size:14px; margin-top:6px; }
  .meta { font-family:ui-monospace,monospace; font-size:11px; color:#5f5f68; text-align:right; line-height:1.7; }
  .grid { display:grid; grid-template-columns:repeat(4,1fr); gap:26px 22px; }
  .item { display:flex; flex-direction:column; gap:8px; }
  .frame { background:#fff; border-radius:14px; padding:8px; box-shadow:0 18px 36px -30px rgba(16,16,20,.55), 0 0 0 1px rgba(16,16,20,.07); }
  img { width:100%; display:block; border-radius:8px; }
  .name { font-weight:700; font-size:15px; display:flex; align-items:center; gap:8px; }
  .num { font-family:ui-monospace,monospace; font-size:11px; color:#a8874e; }
  .note { font-size:12px; color:#5f5f68; }
  footer { margin-top:26px; border-top:1px solid rgba(16,16,20,.14); padding-top:12px; font-size:12px; color:#5f5f68; display:flex; justify-content:space-between; }
</style></head><body>
<header>
  <div>
    <h1>活动海报 · 8 种风格</h1>
    <div class="sub">同一个活动、同一份内容，只换风格。投票选一个默认的，或者按活动类型分着用。</div>
  </div>
  <div class="meta">鲁汶大学上海校友会 · 活动操作台<br>1080 × 1440 · PNG 可直接发朋友圈</div>
</header>
<div class="grid">
${STYLES.map(([name, note], i) => `
  <div class="item">
    <div class="frame"><img src="file://${process.cwd()}/${OUT}/${i + 1}-${name}.png" /></div>
    <div class="name"><span class="num">0${i + 1}</span>${name}</div>
    <div class="note">${note}</div>
  </div>`).join('')}
</div>
<footer>
  <span>投个票：你希望年度聚会用哪一个？</span>
  <span>均为原创实现 · 未使用任何第三方设计模板</span>
</footer>
</body></html>`

writeFileSync(`${OUT}/sheet.html`, html)
const sheet = await browser.newPage()
await sheet.setViewport({ width: 1600, height: 1400, deviceScaleFactor: 2 })
await sheet.goto(`file://${process.cwd()}/${OUT}/sheet.html`, { waitUntil: 'networkidle0' })
await wait(1200)
await sheet.screenshot({ path: 'docs/print/poster-styles.png', fullPage: true })
await sheet.pdf({
  path: 'docs/海报风格对照.pdf',
  width: '420mm', height: '297mm', printBackground: true,
  margin: { top: '0mm', bottom: '0mm', left: '0mm', right: '0mm' },
})
console.log('sheet ok')
await browser.close()
