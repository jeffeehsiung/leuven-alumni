/**
 * 会话监视器：开一个专用浏览器窗口给真人测试，
 * 把点击、报错、慢请求、404 全部写进 debug/session.log。
 * 不碰使用者的日常浏览器配置（独立 user-data-dir）。
 */
import puppeteer from 'puppeteer-core'
import { appendFileSync, mkdirSync } from 'node:fs'

const URL = process.env.MONITOR_URL ?? 'http://localhost:4173/'
const LOG = 'debug/session.log'
const SHOTS = 'debug/shots'
mkdirSync(SHOTS, { recursive: true })

const log = (line) => {
  const text = `${new Date().toISOString()}  ${line}`
  appendFileSync(LOG, text + '\n')
  console.log(text)
}

const browser = await puppeteer.launch({
  executablePath: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  headless: false,
  defaultViewport: null,
  ignoreDefaultArgs: ['--enable-automation'],
  args: [
    '--user-data-dir=/tmp/leuven-monitor-profile',
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1400,950',
    '--disable-features=Translate',
  ],
})

log('=== 监视会话开始 ===')
const attached = new WeakSet()
let shotIndex = 0

async function attach(page) {
  if (attached.has(page)) return
  attached.add(page)
  const url = page.url()
  log(`[page] 打开 ${url}`)

  await page.evaluateOnNewDocument(() => {
    const label = (el) => {
      const testId = el.getAttribute && el.getAttribute('data-testid')
      if (testId) return testId
      const text = (el.innerText || el.value || el.getAttribute('placeholder') || '').trim()
      return text.slice(0, 40) || el.tagName.toLowerCase()
    }
    document.addEventListener(
      'click',
      (event) => {
        const el = event.target.closest('button, a, [role="button"], input[type="submit"], .tab, .card')
        if (!el) return
        console.log('[UI] click → ' + el.tagName.toLowerCase() + ' 「' + label(el) + '」')
      },
      true,
    )
    window.addEventListener('error', (e) => {
      console.log('[UI] window.error: ' + (e.message || 'unknown'))
    })
  })

  page.on('console', (msg) => {
    const text = msg.text()
    const type = msg.type()
    if (text.startsWith('[UI]')) {
      log(`[ui] ${page.url().replace(/^https?:\/\/[^/]+/, '')} ${text.replace('[UI] ', '')}`)
      return
    }
    if (type === 'error') log(`[console.error] ${text}`)
    else if (type === 'warning') log(`[console.warn] ${text}`)
  })

  page.on('pageerror', async (err) => {
    log(`[PAGEERROR] ${err.message}\n${(err.stack ?? '').split('\n').slice(0, 4).join('\n')}`)
    try {
      shotIndex += 1
      const file = `${SHOTS}/error-${String(shotIndex).padStart(2, '0')}.png`
      await page.screenshot({ path: file })
      log(`[shot] ${file}`)
    } catch {
      /* ignore */
    }
  })

  page.on('requestfailed', (req) => {
    log(`[REQFAIL] ${req.method()} ${req.url()} → ${req.failure()?.errorText}`)
  })

  page.on('response', async (res) => {
    const status = res.status()
    if (status >= 400) log(`[HTTP ${status}] ${res.request().method()} ${res.url()}`)
  })

  page.on('framenavigated', (frame) => {
    if (frame === page.mainFrame()) log(`[nav] ${frame.url()}`)
  })

  page.on('dialog', async (dialog) => {
    log(`[dialog] ${dialog.type()}: ${dialog.message()}`)
    await dialog.dismiss().catch(() => {})
  })
}

browser.on('targetcreated', async (target) => {
  if (target.type() === 'page') {
    const page = await target.page()
    if (page) await attach(page)
  }
})

const first = await browser.newPage()
await attach(first)
await first.goto(URL, { waitUntil: 'domcontentloaded' })
log('=== 等待测试操作（关掉窗口即结束） ===')

// 每 15 秒记录一次健康快照（页面数量、URL、是否还有 JS 错误迹象）
setInterval(async () => {
  try {
    const pages = await browser.pages()
    const alive = pages.filter((p) => !p.isClosed()).length
    log(`[hb] 页面数=${alive} url=${pages[0]?.url() ?? '—'}`)
  } catch {
    /* ignore */
  }
}, 15000)
