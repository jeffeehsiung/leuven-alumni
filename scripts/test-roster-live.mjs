import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'],
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await page.setViewport({ width: 1280, height: 1000, deviceScaleFactor: 2 })
await page.goto('https://jeffeehsiung.github.io/leuven-alumni/', { waitUntil: 'networkidle0' })
await wait(2000)
const header = await page.evaluate(() => ({
  title: document.querySelector('.brand-title')?.textContent,
  flag: document.querySelector('.env-flag')?.textContent,
}))
console.log('顶部:', JSON.stringify(header))

await page.select('[data-testid="role-select"]', 'admin')
await wait(800)
await page.evaluate(() => {
  const t = [...document.querySelectorAll('button.tab')].find((b) => b.textContent.includes('后台'))
  t?.click()
})
await wait(1000)
await page.evaluate(() => {
  const el = document.querySelector('[data-testid="roster-text"]')
  const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set
  setter.call(el, '张伟 2012 半导体 华虹\n李雷-2015-生物医药-某某资本\n12级 韩梅梅 微电子')
  el.dispatchEvent(new Event('input', { bubbles: true }))
})
await wait(300)
await page.click('[data-testid="roster-parse"]')
await wait(500)
const preview = await page.evaluate(() =>
  [...document.querySelectorAll('table tbody tr')].slice(0, 3).map((r) => r.innerText.replace(/\s+/g, ' ').slice(0, 40)),
)
console.log('解析预览:', JSON.stringify(preview))
await page.screenshot({ path: 'screenshots/v19-roster.png' })
await page.click('[data-testid="roster-import"]')
await wait(4000)
const result = await page.evaluate(() => [...document.querySelectorAll('.muted.small')].map((n) => n.textContent).find((t) => t?.includes('导入')))
console.log('导入结果:', result)
await browser.close()
console.log(JSON.stringify({ errors }))
