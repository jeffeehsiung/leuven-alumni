import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new', args: ['--no-sandbox'],
})
const page = await browser.newPage()
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await page.setViewport({ width: 1280, height: 1000 })
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle0' })
await wait(900)
await page.select('[data-testid="role-select"]', 'admin')
await wait(500)
const goEvents = async () => {
  await page.evaluate(() => {
    const t = [...document.querySelectorAll('button.tab')].find((b) => b.textContent.includes('活动'))
    t?.click()
  })
  await wait(700)
}
const openPoster = async (index) => {
  await page.evaluate((i) => document.querySelectorAll('.event-card')[i]?.click(), index)
  await wait(700)
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('.modal button')].find((x) => x.textContent.trim() === '生成海报')
    b?.click()
  })
  await wait(2200)
}
const active = () => page.evaluate(() => document.querySelector('.poster-controls .chip-on')?.textContent.trim())

await goEvents()
await openPoster(0)
const auto0 = await active()
console.log('活动 1 自动风格:', auto0)

// 手动选一个和自动不同的
await page.evaluate(() => {
  const b = [...document.querySelectorAll('.poster-controls .chip')].find((x) => x.textContent.trim() === '网格')
  b?.click()
})
await wait(1200)
console.log('手动选后:', await active())

// 关掉再开
await page.evaluate(() => document.querySelector('.modal-mask')?.click())
await wait(600)
await openPoster(0)
const reopened = await active()
console.log('重开后的风格:', reopened)

// 换一个
const before = await active()
await page.evaluate(() => {
  const b = [...document.querySelectorAll('.poster-controls .chip')].find((x) => x.textContent.includes('换一个'))
  b?.click()
})
await wait(1200)
console.log(`换一个: ${before} → ${await active()}`)

await browser.close()
