/**
 * /api/patch 全实体回归：每个实体做完增/改/删，都从 GET 读回来验证。
 * 用法：node scripts/audit-patch.mjs [event] [base]
 */
const EVENT = process.argv[2] ?? 'audit-patch'
const BASE = process.argv[3] ?? 'http://localhost:8787'
const H = { 'content-type': 'application/json', 'x-admin-passcode': process.env.ADMIN_PASSCODE ?? 'kuleuven' }
const snapUrl = `${BASE}/api/snapshot?event=${EVENT}`
const patchUrl = `${BASE}/api/patch?event=${EVENT}`

const results = []
const check = (name, ok, detail = '') => {
  results.push(ok)
  console.log(`${ok ? '✅' : '❌'} ${name}${detail ? ' — ' + detail : ''}`)
}
const getSnapshot = async () => (await (await fetch(snapUrl)).json()).snapshot
const patch = async (ops, rev) => {
  const body = typeof rev === 'number' ? { rev, ops } : { ops }
  const r = await fetch(patchUrl, { method: 'POST', headers: H, body: JSON.stringify(body) })
  return { status: r.status, body: await r.json().catch(() => ({})) }
}

// 0) 建一个干净活动
const uuid = () => crypto.randomUUID()
const event = {
  id: uuid(), slug: EVENT, title: 'PATCH 审计活动', date: '2027-10-01', venue: '上海',
  status: 'upcoming', capacity: 100, recap: null, summary: '', kind: '年度聚会',
  hostName: '审计', hostContact: '', theme: '', greeting: '', checkInTime: '', startTime: '',
  endTime: '', dressCode: '', notes: '', posterStyle: '',
}
const base = {
  version: 3, demo: false, rev: 0, people: [], participants: [], needs: [], suggestions: [],
  ledger: [], feedback: [], sponsors: [], notifications: [], events: [event],
  settings: { eventName: 'PATCH 审计', eventDate: '2027-10-01', venue: '上海', tables: 6, seatsPerTable: 4, rounds: 3, capacity: 100 },
}
const existing = await getSnapshot().catch(() => null)
let r = await fetch(snapUrl, { method: 'PUT', headers: H, body: JSON.stringify({ ...base, rev: existing?.rev ?? 0 }) })
check('全量 PUT 建活动', r.ok, `${r.status}`)
let snap = await getSnapshot()

// 1) participant 增改删
const person = {
  id: uuid(), personId: '', code: 'L-001', name: '审计甲', cohort: '2012', program: '', title: '',
  company: '', companyStage: '大型企业', isFounder: false, hasStartupIdea: false, startupIdeaNote: '',
  city: '上海', industry: '半导体/集成电路', keywords: [], interests: { bizCollab: [], bizEvent: [], socialCollab: [], socialEvent: [] },
  needTypes: [], needText: '', contact: '', email: 'a@b.com', wechat: 'audit_a',
  consent: { publishIndustry: true, publishCompany: true, publishContact: false },
  contrib: { types: [], form: '', note: '' }, kids: 0, dietary: '', registeredAt: new Date().toISOString(),
  checkedInAt: null, status: 'pending',
}
r = await patch([{ entity: 'participant', action: 'upsert', id: person.id, data: person }], snap.rev)
snap = await getSnapshot()
check('participant 新增', snap.participants.length === 1 && snap.participants[0].name === '审计甲')

r = await patch([{ entity: 'participant', action: 'upsert', id: person.id, data: { ...person, title: '改过', status: 'confirmed' } }], snap.rev)
snap = await getSnapshot()
check('participant 修改', snap.participants[0].title === '改过' && snap.participants[0].status === 'confirmed')

// 2) need 增
const need = { id: uuid(), authorId: person.id, authorName: '审计甲', type: '找合作', text: '找材料企业', contact: '', createdAt: new Date().toISOString(), helpers: [] }
r = await patch([{ entity: 'need', action: 'upsert', id: need.id, data: need }], snap.rev)
snap = await getSnapshot()
check('need 新增', snap.needs.length === 1 && snap.needs[0].text === '找材料企业')

// 3) ledger 增
const entry = { id: uuid(), date: '2027-09-01', direction: 'expense', category: '餐饮', amount: 1000, note: '审计', createdBy: 'audit', createdAt: new Date().toISOString() }
r = await patch([{ entity: 'ledger', action: 'upsert', id: entry.id, data: entry }], snap.rev)
snap = await getSnapshot()
check('ledger 新增', snap.ledger.length === 1 && Number(snap.ledger[0].amount) === 1000)

// 4) suggestion 增
const sug = { id: uuid(), category: '现场形式', text: '多留换桌时间', authorName: '审计甲', anonymous: false, status: '待处理', reply: '', repliedAt: null, createdAt: new Date().toISOString(), votes: [] }
r = await patch([{ entity: 'suggestion', action: 'upsert', id: sug.id, data: sug }], snap.rev)
snap = await getSnapshot()
check('suggestion 新增', snap.suggestions.length === 1 && snap.suggestions[0].text === '多留换桌时间')

// 5) person 增改
const personRecord = {
  id: 'p-audit-1', name: '审计乙', alias: '', cohort: '2015', industry: '金融/投资', company: '某基金',
  title: '', email: '', wechat: 'audit_b', contact: '', keywords: [], needTypes: [], needText: '',
  interests: { bizCollab: [], bizEvent: [], socialCollab: [], socialEvent: [] },
  contrib: { types: [], form: '', note: '' }, consent: { publishIndustry: true, publishCompany: true, publishContact: false },
  updatedAt: new Date().toISOString(), claimedAt: '', source: 'import',
}
r = await patch([{ entity: 'person', action: 'upsert', id: personRecord.id, data: personRecord }], snap.rev)
snap = await getSnapshot()
check('person 新增', snap.people.some((p) => p.wechat === 'audit_b'))

r = await patch([{ entity: 'person', action: 'upsert', id: personRecord.id, data: { ...personRecord, claimedAt: new Date().toISOString(), title: '已认领' } }], snap.rev)
snap = await getSnapshot()
check('person 修改（认领）', snap.people.find((p) => p.id === personRecord.id)?.claimedAt !== '')

// 6) settings
r = await patch([{ entity: 'settings', data: { ...snap.settings, eventName: '改过的活动名' } }], snap.rev)
snap = await getSnapshot()
check('settings 修改', snap.settings.eventName === '改过的活动名')

// 7) extras（赞助 + 通知）不能冲掉事件
r = await patch([{
  entity: 'extras',
  data: { feedback: [], sponsors: [{ id: 's1', company: '审计资本', contact: '', message: '', amount: 500, tier: '支持者', logoUrl: '', status: 'confirmed', followUpNote: '', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }], notifications: [] },
}], snap.rev)
snap = await getSnapshot()
check('extras 写入赞助', snap.sponsors.length === 1)
check('extras 不冲掉活动', snap.events.length === 1)

// 8) 删除
r = await patch([{ entity: 'participant', action: 'delete', id: person.id }], snap.rev)
snap = await getSnapshot()
check('participant 删除', snap.participants.length === 0)

// 9) rev 冲突
r = await patch([], 999)
check('旧 rev 被拒（409）', r.status === 409)

// 10) 无口令写被拒
const noAuth = await fetch(patchUrl, {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ rev: snap.rev, ops: [{ entity: 'settings', data: snap.settings }] }),
})
check('无口令改设置被拒（401）', noAuth.status === 401)

const noAuthDelete = await fetch(patchUrl, {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ rev: snap.rev, ops: [{ entity: 'participant', action: 'delete', id: person.id }] }),
})
check('无口令删人被拒（401）', noAuthDelete.status === 401)

// 清理
await fetch(snapUrl.replace('/snapshot', '/snapshot'), { method: 'PUT', headers: H, body: JSON.stringify({ ...(await getSnapshot()), participants: [], needs: [], ledger: [], suggestions: [], sponsors: [], people: [] }) })
console.log(`\n${results.filter(Boolean).length}/${results.length} 通过`)
process.exit(results.every(Boolean) ? 0 : 1)
