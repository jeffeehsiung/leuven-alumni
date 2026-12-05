import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
await page.setViewport({ width: 1280, height: 1200, deviceScaleFactor: 2 })
await page.goto('https://jeffeehsiung.github.io/leuven-alumni/?lang=en', { waitUntil: 'networkidle0' })
await wait(2500)
await page.evaluate(() => { [...document.querySelectorAll('button.tab')].find(x=>x.textContent.includes('Events'))?.click() })
await wait(900)
const cards = await page.evaluate(() => [...document.querySelectorAll('.event-title')].map(n => n.textContent.trim()))
console.log('活动:', JSON.stringify(cards))
await page.screenshot({ path: 'screenshots/v53-demo-events.png', fullPage: true })
// 打开已结束那场，看多相册
await page.evaluate(() => {
  const cards = [...document.querySelectorAll('.event-card, .event')]
  const past = cards.find((c) => /annual gathering|领事馆/i.test(c.textContent) && /Past/i.test(c.textContent))
  ;(past || cards[1])?.click()
})
await wait(900)
const links = await page.evaluate(() => [...document.querySelectorAll('.recap-links button, .recap-links a')].map(n => n.textContent.trim()))
console.log('回顾链接:', JSON.stringify(links))
await page.screenshot({ path: 'screenshots/v54-demo-recap.png' })
await browser.close()
