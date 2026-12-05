#!/usr/bin/env node
/**
 * 沙盒活动管理：演示、培训、试功能都用它，不碰正式数据。
 *
 *   node scripts/sandbox.mjs reset [slug]   清空沙盒（保留空活动）
 *   node scripts/sandbox.mjs status [slug]  看沙盒里有多少数据
 *
 * 沙盒是一个独立 event slug，参与者按 event_id 隔离，互不影响。
 */


const API = process.env.API_URL ?? 'http://localhost:8787'
const PASSCODE = process.env.ADMIN_PASSCODE ?? 'kuleuven'
const action = process.argv[2] ?? 'status'
const slug = process.argv[3] ?? 'demo'

const empty = (rev) => ({
  version: 3,
  demo: false,
  rev,
  settings: {
    eventName: '沙盒活动（演示用）',
    eventDate: '2027-06-12',
    venue: '上海',
    tables: 6,
    seatsPerTable: 4,
    rounds: 3,
    capacity: 160,
  },
  participants: [],
  needs: [],
  suggestions: [],
  ledger: [],
  feedback: [],
  sponsors: [],
  notifications: [],
  events: [
    {
      id: 'demo-2027',
      slug,
      title: '沙盒活动（演示用）',
      date: '2027-06-12',
      venue: '上海',
      status: 'upcoming',
      summary: '这个活动里的数据随便改，不会影响正式活动。',
      capacity: 160,
      recap: null,
      kind: '年度聚会',
      hostName: '校友会',
      hostContact: '',
    },
  ],
})

const get = async () => {
  const res = await fetch(`${API}/api/snapshot?event=${slug}`)
  if (!res.ok) throw new Error('GET 失败：' + res.status)
  return (await res.json()).snapshot
}

if (action === 'status') {
  const snapshot = await get()
  if (!snapshot) {
    console.log(`沙盒「${slug}」还不存在。跑一次 node scripts/sandbox.mjs reset ${slug}`)
    process.exit(0)
  }
  console.log(
    `沙盒「${slug}」：${snapshot.participants.length} 位校友 · ${snapshot.needs.length} 条需求 · rev ${snapshot.rev}`,
  )
  console.log(`打开：${new URL('/', API).href}?event=${slug}（前端域名后面同样加 ?event=${slug}）`)
}

if (action === 'reset') {
  const current = await get().catch(() => null)
  const rev = current?.rev ?? 0
  const res = await fetch(`${API}/api/snapshot?event=${slug}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', 'x-admin-passcode': PASSCODE },
    body: JSON.stringify(empty(rev)),
  })
  console.log(res.ok ? `沙盒「${slug}」已清空` : `清空失败：${res.status}`)
  process.exit(res.ok ? 0 : 1)
}
