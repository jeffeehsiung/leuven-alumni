import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new', args: ['--no-sandbox'],
})
const page = await browser.newPage()
await page.goto('file:///Volumes/T7/code/leuven-alumni/docs/print/adoption-brief.html', { waitUntil: 'networkidle0' })
await new Promise((r) => setTimeout(r, 700))
await page.pdf({ path: 'docs/采纳说明.pdf', format: 'A4', printBackground: true, margin: { top: '0', bottom: '0', left: '0', right: '0' } })
await page.screenshot({ path: 'screenshots/v18-brief.png', fullPage: true })
await browser.close()
console.log('brief pdf ok')
