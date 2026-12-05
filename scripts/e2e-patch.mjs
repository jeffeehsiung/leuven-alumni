/** 验证前端走 /api/patch 单行写入 */
import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
const requests = []
const logs = []
page.on('console', (m) => { if (m.text().includes('[repo]')) logs.push(m.text()) })
page.on('request', (r) => {
  const url = r.url()
  if (url.includes('/api/')) requests.push(`${r.method()} ${url.split('/api/')[1].split('?')[0]}`)
})
await page.setViewport({ width: 1280, height: 1000 })
await page.goto('http://localhost:4174/', { waitUntil: 'networkidle0' })
await wait(1500)
await page.select('[data-testid="role-select"]', 'admin')
await wait(500)
await page.evaluate(() => { const b=[...document.querySelectorAll('button.tab')].find(x=>x.textContent.includes('后台')); b?.click() })
await wait(900)
// 改一个设置触发保存
await page.evaluate(() => {
  const input = document.querySelector('.pad input.input')
  if (!input) return
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
  setter.call(input, 'PATCH 验证活动')
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
  input.blur()
})
await wait(1500)
// 再改一次
await page.evaluate(() => {
  const input = document.querySelector('.pad input.input')
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
  setter.call(input, 'PATCH 验证活动 2')
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
  input.blur()
})
await wait(1500)
console.log('API 调用:', JSON.stringify(requests))
console.log('日志:', JSON.stringify(logs))
await browser.close()
