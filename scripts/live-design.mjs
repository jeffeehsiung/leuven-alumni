import puppeteer from 'puppeteer-core'
const errors = []
const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'],
})
async function shot(w, h, file, tab) {
  const page = await browser.newPage()
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 2, isMobile: w < 700, hasTouch: w < 700 })
  page.on('pageerror', (e) => errors.push(file + ': ' + e.message))
  await page.goto('https://jeffeehsiung.github.io/leuven-alumni/', { waitUntil: 'networkidle0' })
  await new Promise((r) => setTimeout(r, 900))
  if (tab) {
    await page.evaluate((t) => {
      const b = [...document.querySelectorAll('button.tab')].find((x) => x.textContent.includes(t))
      b?.click()
    }, tab)
    await new Promise((r) => setTimeout(r, 800))
  }
  await page.screenshot({ path: 'screenshots/' + file })
  await page.close()
}
await shot(1440, 1000, 'live-desktop.png')
await shot(1440, 1000, 'live-cards.png', '电子名片')
await shot(390, 844, 'live-mobile.png', '电子名片')
console.log(JSON.stringify({ errors }, null, 2))
await browser.close()
