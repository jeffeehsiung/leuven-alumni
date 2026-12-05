import puppeteer from 'puppeteer-core'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
await page.setViewport({ width: 1280, height: 420, deviceScaleFactor: 2 })
await page.goto('https://jeffeehsiung.github.io/leuven-alumni/?lang=en', { waitUntil: 'networkidle0' })
await wait(2600)
const switchTo = async (slug) => {
  await page.evaluate((s) => {
    const sel = document.querySelector('[data-testid="event-select"]')
    const set = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set
    set.call(sel, s); sel.dispatchEvent(new Event('change', { bubbles: true }))
  }, slug)
  await wait(2200)
  return page.evaluate(() => ({
    title: document.querySelector('.brand-title')?.textContent?.trim(),
    sub: document.querySelector('.brand-sub')?.textContent?.trim().replace(/\s+/g, ' ').slice(0, 60),
    banner: document.querySelector('.switch-banner')?.innerText.replace(/\s+/g,' ').slice(0, 80) ?? '(none)',
  }))
}
for (const slug of ['belgian-christmas', 'kuleuven-2026-winter', 'preview', 'belgian-christmas']) {
  console.log(slug, '→', JSON.stringify(await switchTo(slug)))
}
await page.screenshot({ path: 'screenshots/v60-switch-final.png' })
await browser.close()
