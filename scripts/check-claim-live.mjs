import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
await page.setViewport({ width: 1280, height: 1000 })
await page.goto('https://jeffeehsiung.github.io/leuven-alumni/?claim=1', { waitUntil: 'networkidle0' })
await wait(2200)
const has = await page.evaluate(() => Boolean(document.querySelector('[data-testid="claim-search"]')))
console.log('?claim=1 是否直接打开认领弹窗:', has)
await browser.close()
