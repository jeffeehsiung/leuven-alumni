import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message))
await page.setCacheEnabled(false)
await page.setViewport({ width: 1320, height: 1300 })
await page.goto('http://localhost:4173/?lang=en', { waitUntil: 'networkidle0' })
await wait(1500)
await page.select('[data-testid="role-select"]', 'admin')
await wait(500)
const gate = await page.$('[data-testid="admin-passcode"]')
if (gate) { await page.type('[data-testid="admin-passcode"]', 'kuleuven'); await page.click('[data-testid="admin-passcode-ok"]'); await wait(1200) }
await page.evaluate(() => { [...document.querySelectorAll('button.tab')].find(x=>x.textContent.includes('Events'))?.click() })
await wait(700)
await page.evaluate(() => { document.querySelector('.event-card, .event')?.click() })
await wait(700)
await page.evaluate(() => { [...document.querySelectorAll('.modal button')].find(x=>/poster|海报/i.test(x.textContent))?.click() })
await wait(2000)

const hash = () => page.evaluate(() => {
  const c = document.querySelector('.poster-canvas')
  if (!c) return 'none'
  const d = c.getContext('2d').getImageData(0, 0, 40, 40).data
  return Array.from(d.slice(0, 12)).join(',')
})
console.log('初始画布样本:', await hash())

// 点第二个风格
await page.evaluate(() => { const btns=[...document.querySelectorAll('.poster-side button, .poster-controls button, .modal button')]; const style=btns.find(b=>/深夜蓝|Marble|Night|Frost/i.test(b.textContent)); style?.click() })
await wait(1200)
console.log('换风格后:', await hash())

// Details 展开
await page.evaluate(() => { [...document.querySelectorAll('button')].find(b=>/Details|补充信息/i.test(b.textContent))?.click() })
await wait(900)
console.log('details 面板存在:', await page.evaluate(() => Boolean(document.querySelector('.poster-details'))))
console.log('details 输入框数量:', await page.evaluate(() => document.querySelectorAll('.poster-details input').length))

// 下载
const client = await page.target().createCDPSession()
await client.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: '/tmp/poster-dl' }).catch(() => {})
await page.evaluate(() => { [...document.querySelectorAll('button')].find(b=>/Download PNG|下载/i.test(b.textContent))?.click() })
await wait(2000)
console.log('错误:', JSON.stringify(errors.slice(0,3)))
await browser.close()
