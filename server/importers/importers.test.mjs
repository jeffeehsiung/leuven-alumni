/**
 * 导入器单测：不联网，用最小 HTML 片段验证解析逻辑。
 * 跑法：npm run test:server
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolveAdapter, importFromUrl, ImportError, supportedPlatforms } from './index.mjs'
import { huodongxingAdapter } from './huodongxing.mjs'
import { glueupAdapter } from './glueup.mjs'

const HDX_HTML = `<!doctype html><html><head>
<meta property="og:title" content="测试校友聚会" />
<meta property="og:description" content="一场测试活动,活动时间,预约报名" />
</head><body>
<script>
    var ativityJson = {"Id":1,"Title":"测试校友聚会","Start":"\\/Date(1796378400000)\\/","End":"\\/Date(1796391000000)\\/","City":"长宁","Address":"武夷路127号","MaxInstance":500,"InstanceNumber":89,"ActivityTickets":[{"Price":148,"Title":"校友票"}]}
</script>
</body></html>`

const GLUEUP_HTML = `<!doctype html><html><head>
<meta property="og:title" content="BELGIAN Christmas | VLIS" />
<meta name="description" content="A delicious Christmas dinner." />
</head><body>
<meta itemprop="startDate" content="2026-12-10T19:30:00+08:00" />
<meta itemprop="endDate" content="2026-12-10T22:00:00+08:00" />
<span itemprop="name">Crave Brunch &amp; Bistro</span>
<span itemprop="streetAddress">上海市静安区南京西路1266号</span>
<span itemprop="addressLocality">上海</span>
<p>MENU 268 RMB</p>
</body></html>`

test('host 匹配是 O(1) 且大小写不敏感', () => {
  assert.equal(resolveAdapter('www.huodongxing.com')?.id, 'huodongxing')
  assert.equal(resolveAdapter('HUODONGXING.COM')?.id, 'huodongxing')
  assert.equal(resolveAdapter('app.glueup.cn')?.id, 'glueup')
  assert.equal(resolveAdapter('evil.com'), null)
})

test('活动行：解析内嵌 ativityJson', () => {
  const draft = huodongxingAdapter.extract(HDX_HTML)
  assert.equal(draft.title, '测试校友聚会')
  assert.equal(draft.date, '2026-12-04')
  assert.equal(draft.time, '18:00')
  assert.equal(draft.endTime, '21:30')
  assert.equal(draft.venue, '长宁 · 武夷路127号')
  assert.equal(draft.capacity, 500)
  assert.equal(draft.price, '148')
  assert.equal(draft.registered, 89)
})

test('活动行：JSON 坏掉时回退到 og 标签', () => {
  const broken = `<html><head>
    <meta property="og:title" content="回退标题" />
  </head><body>
  <script>
      var ativityJson = {"Title": oops, 这不是合法 JSON}
  </script>
  </body></html>`
  const draft = huodongxingAdapter.extract(broken)
  assert.equal(draft.title, '回退标题')
  assert.equal(draft.date, '')
})

test('Glue Up：解析 schema.org 微数据', () => {
  const draft = glueupAdapter.extract(GLUEUP_HTML)
  assert.equal(draft.title, 'BELGIAN Christmas')
  assert.equal(draft.date, '2026-12-10')
  assert.equal(draft.time, '19:30')
  assert.equal(draft.endTime, '22:00')
  assert.match(draft.venue, /南京西路1266号/)
  assert.match(draft.summary, /Christmas dinner/)
})

test('不支持的平台抛 ImportError', async () => {
  await assert.rejects(
    () => importFromUrl('https://example.com/event/1'),
    (error) => error instanceof ImportError && error.code === 'unsupported',
  )
})

test('非法链接抛 bad-url', async () => {
  await assert.rejects(() => importFromUrl('not-a-url'), (e) => e.code === 'bad-url')
  await assert.rejects(() => importFromUrl('file:///etc/passwd'), (e) => e.code === 'bad-url')
})

test('平台清单可枚举', () => {
  const platforms = supportedPlatforms()
  assert.equal(platforms.length, 2)
  assert.deepEqual(platforms.map((p) => p.id).sort(), ['glueup', 'huodongxing'])
})
