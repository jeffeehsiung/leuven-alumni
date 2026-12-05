import puppeteer from 'puppeteer-core'
const EXEC = '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'
const errors = []
const browser = await puppeteer.launch({ executablePath: EXEC, headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'] })

async function shoot(width, height, tag, tabs) {
  const page = await browser.newPage()
  await page.setViewport({ width, height, deviceScaleFactor: 2, isMobile: width < 700, hasTouch: width < 700 })
  page.on('pageerror', (e) => errors.push(tag + ' pageerror: ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(tag + ' console: ' + m.text()) })
  await page.goto('http://localhost:4173/', { waitUntil: 'networkidle0' })
  await new Promise((r) => setTimeout(r, 700))
  await page.screenshot({ path: `screenshots/${tag}-1-home.png` })
  for (const [label, name] of tabs) {
    await page.evaluate((t) => {
      const b = [...document.querySelectorAll('button.tab')].find((x) => x.textContent.includes(t))
      b?.click()
    }, label)
    await new Promise((r) => setTimeout(r, 650))
    await page.screenshot({ path: `screenshots/${tag}-${name}.png` })
  }
  await page.close()
}

await shoot(1440, 1000, 'd', [['电子名片', '2-cards'], ['建议区', '3-feedback'], ['名帖墙', '4-wall']])
await shoot(390, 844, 'm', [['电子名片', '2-cards'], ['报名', '3-register']])

const probe = await browser.newPage()
await probe.setViewport({ width: 1440, height: 900 })
await probe.goto('http://localhost:4173/', { waitUntil: 'networkidle0' })
const metrics = await probe.evaluate(() => {
  const body = getComputedStyle(document.body)
  const stat = document.querySelector('.stat-value')
  return {
    bodyFont: body.fontSize,
    bodyFamily: body.fontFamily.split(',')[0],
    statFont: stat ? getComputedStyle(stat).fontSize : null,
    cardRadius: getComputedStyle(document.querySelector('.card')).borderRadius,
    overflowX: document.documentElement.scrollWidth > window.innerWidth,
  }
})
console.log(JSON.stringify({ metrics, errors }, null, 2))
await browser.close()
