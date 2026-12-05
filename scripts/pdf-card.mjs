import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: 'new', args: ['--no-sandbox'],
})
const page = await browser.newPage()
await page.goto('file:///Volumes/T7/code/leuven-alumni/docs/print/demo-card.html', { waitUntil: 'networkidle0' })
await new Promise((r) => setTimeout(r, 600))
await page.pdf({
  path: 'docs/演示操作卡.pdf',
  format: 'A4',
  printBackground: true,
  margin: { top: '10mm', bottom: '10mm', left: '10mm', right: '10mm' },
})
await browser.close()
console.log('pdf ok')
