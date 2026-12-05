import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
const res = []
page.on('response', async (r) => {
  if (r.url().includes('/api/register') || r.url().includes('/api/patch')) {
    let body = ''
    try { body = (await r.text()).slice(0, 300) } catch {}
    res.push(`${r.request().method()} ${r.status()} ${r.url().replace(/^https?:\/\/[^/]+/, '')} ${body}`)
  }
})
await page.setViewport({ width: 1280, height: 1000 })
await page.goto('https://jeffeehsiung.github.io/leuven-alumni/?lang=zh', { waitUntil: 'networkidle0' })
await wait(2500)
const gate = await page.$('[data-testid="admin-passcode"]')
if (gate) { await page.type('[data-testid="admin-passcode"]', 'kuleuven'); await page.click('[data-testid="admin-passcode-ok"]'); await wait(800) }
await page.evaluate(() => { [...document.querySelectorAll('button.tab')].find(x=>x.textContent.includes('报名'))?.click() })
await wait(1200)
await page.type('[data-testid="reg-name"]', 'UI 测试' + Date.now().toString().slice(-4))
await page.type('[data-testid="reg-cohort"]', '2015')
const selects = await page.$$('select')
console.log('select 数量:', selects.length)
// 行业
await page.evaluate(() => {
  const s = document.querySelector('[data-testid="reg-industry"]')
  if (s) { const set = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set; set.call(s, s.options[1].value); s.dispatchEvent(new Event('change',{bubbles:true})) }
})
await wait(300)
await page.type('[data-testid="reg-email"]', 'ui@example.com')
await page.type('[data-testid="reg-wechat"]', 'ui_wx_' + Date.now().toString().slice(-4))
await page.click('[data-testid="reg-submit"]')
await wait(2500)
const msg = await page.evaluate(() => (document.body.innerText.match(/提交失败[^\n]*|登记成功[^\n]*|已进入候补[^\n]*|请填写[^\n]*/) || [''])[0])
console.log('提示:', msg)
console.log('网络:', JSON.stringify(res, null, 1))
await browser.close()
