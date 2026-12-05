import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
for (const slug of ['kuleuven-2026-winter', 'belgian-christmas', 'preview']) {
  await page.goto(`https://jeffeehsiung.github.io/leuven-alumni/?lang=en&event=${slug}`, { waitUntil: 'networkidle0' })
  await wait(2600)
  console.log(slug, '→', await page.evaluate(() => ({
    url: location.search,
    title: document.querySelector('.brand-title')?.textContent?.trim(),
    sub: document.querySelector('.brand-sub')?.textContent?.trim().replace(/\s+/g,' ').slice(0, 50),
    select: document.querySelector('[data-testid="event-select"]')?.value,
  })))
}
await browser.close()
