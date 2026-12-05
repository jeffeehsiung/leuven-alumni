import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'],
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await page.setViewport({ width: 1320, height: 1200, deviceScaleFactor: 2 })
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle0' })
await wait(900)
await page.select('[data-testid="role-select"]', 'admin')
await wait(500)
await page.evaluate(() => { const t=[...document.querySelectorAll('button.tab')].find(b=>b.textContent.includes('活动')); t?.click() })
await wait(700)
await page.evaluate(() => document.querySelectorAll('.event-card')[0]?.click())
await wait(700)
await page.evaluate(() => { const b=[...document.querySelectorAll('.modal button')].find(x=>x.textContent.trim()==='生成海报'); b?.click() })
await wait(2200)
// 打开补充信息并填
await page.evaluate(() => { const b=[...document.querySelectorAll('.poster-controls .btn')].find(x=>x.textContent.includes('补充信息')); b?.click() })
await wait(300)
const inputs = await page.$$('.poster-details input')
const fill = async (i, text) => { await inputs[i].click({ clickCount: 3 }); await page.keyboard.type(text) }
await fill(0, 'Welcome to join our annual gathering')
await fill(1, '把「听报告」换成「认识人」')
await fill(2, '18:30')
await fill(3, '19:00')
await fill(4, '22:00')
await fill(5, 'Smart casual')
const ta = await page.$('.poster-details textarea')
await ta.click({ clickCount: 3 })
await page.keyboard.type('名额 160 人，报满即止。活动全程有摄影。')
const hostInputs = await page.$$('.poster-details input')
await hostInputs[6].click({ clickCount: 3 })
await page.keyboard.type('鲁汶大学华东校友会')
await page.click('.poster-preview')
await wait(1800)
const canvas = await page.$('.poster-canvas')
await canvas.screenshot({ path: 'screenshots/v23-poster-rich.png' })
console.log(JSON.stringify({ errors, size: await page.evaluate(() => {
  const c = document.querySelector('.poster-canvas'); return `${c.width}x${c.height}`
}) }))
await browser.close()
