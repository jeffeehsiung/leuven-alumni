import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'],
})
const page = await browser.newPage()
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await page.setViewport({ width: 1280, height: 1100, deviceScaleFactor: 2 })
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle0' })
await wait(800)
await page.select('[data-testid="role-select"]', 'admin')
await wait(500)
await page.evaluate(() => {
  const t = [...document.querySelectorAll('button.tab')].find((b) => b.textContent.includes('活动'))
  t?.click()
})
await wait(600)
await page.click('[data-testid="import-open"]')
await wait(500)

const poster = `BELGIAN Christmas
Let's unite all Belgians for a delicious dinner to celebrate Christmas.
THURSDAY DECEMBER 10th - 19H00-30
GIFT SHARING : MAX 100RMB !!!
MENU 268 RMB
上海市静安区南京西路1266号上海恒隆广场商场 W104B号铺位`

await page.evaluate((text) => {
  const el = document.querySelector('[data-testid="import-text"]')
  const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set
  setter.call(el, text)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}, poster)
await wait(300)
await page.click('[data-testid="import-parse"]')
await wait(600)
await page.screenshot({ path: 'screenshots/v8-import.png' })
console.log(JSON.stringify(await page.evaluate(() => ({
  hits: document.querySelector('.import-hits')?.textContent,
  title: document.querySelector('.import-preview input')?.value,
}))))
await browser.close()
