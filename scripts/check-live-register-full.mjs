import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
const net = []
page.on('response', (r) => { if (r.url().includes('/api/register')) net.push(r.status()) })
await page.setViewport({ width: 1280, height: 1000, deviceScaleFactor: 2 })
await page.goto('https://jeffeehsiung.github.io/leuven-alumni/?lang=en&tab=register&event=belgian-christmas', { waitUntil: 'networkidle0' })
await wait(2600)
await page.type('[data-testid="reg-name"]', 'Live Tester ' + Date.now().toString().slice(-4))
await page.type('[data-testid="reg-cohort"]', '08')
await page.type('[data-testid="reg-email"]', 'live@example.com')
await page.type('[data-testid="reg-wechat"]', 'live_wx_' + Date.now().toString().slice(-4))
await page.evaluate(() => {
  const ind = document.querySelector('[data-testid="reg-industry"]')
  const set = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set
  set.call(ind, '金融/投资'); ind.dispatchEvent(new Event('change', { bubbles: true }))
})
// 勾选「New friends / 拓展交友圈」
await page.evaluate(() => {
  const chip = [...document.querySelectorAll('.chip')].find((c) => /New friends|拓展交友圈/.test(c.textContent))
  chip?.click()
})
await page.click('[data-testid="reg-submit"]')
await wait(3000)
console.log('register 响应:', JSON.stringify(net))
console.log('结果:', await page.evaluate(() => (document.body.innerText.match(/登记成功[^\n]*|已进入候补[^\n]*|提交失败[^\n]*|Registered[^\n]*|waitlist[^\n]*/) || [''])[0]))
await page.screenshot({ path: 'screenshots/v61-register-ok.png' })
await browser.close()
