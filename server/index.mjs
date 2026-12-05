/**
 * 极简 REST API：把 AppSnapshot 映射到 PostgreSQL。
 *
 * 端点：
 *   GET  /api/health
 *   GET  /api/snapshot?event=<slug>
 *   PUT  /api/snapshot?event=<slug>   乐观锁：body.rev 必须与库里一致，否则 409
 *   POST /api/register?event=<slug>   原子分配编号 + 容量判断（并发安全）
 *   POST /api/notify                  企业微信群机器人
 */
import { createServer } from 'node:http'
import { pathToFileURL } from 'node:url'
import { Pool } from 'pg'

const PORT = Number(process.env.PORT ?? 8787)
const DATABASE_URL = process.env.DATABASE_URL ?? 'postgresql://localhost/leuven_alumni'
const DEFAULT_EVENT = '2027-shanghai'
const MAX_BODY_BYTES = 2 * 1024 * 1024

const pool = new Pool({ connectionString: DATABASE_URL, max: 8 })

/**
 * CORS_ORIGIN 支持逗号分隔的多个来源（线上域名 + 本地调试）。
 * 按请求的 Origin 逐条匹配，匹配不上就不回 ACAO，浏览器会自己拦。
 */
/**
 * 演示用的管理员口令（不是真正的认证）。
 * 作用：让「管理者视角」有个门槛，避免任何拿到链接的人都能改数据。
 * 上线换口令：Vercel 环境变量 ADMIN_PASSCODE。
 */
const ADMIN_PASSCODE = process.env.ADMIN_PASSCODE ?? 'kuleuven'

/** 管理权限：签名令牌有效，或者口令正确（后者只为兼容老脚本） */
function isAdminRequest(req) {
  const session = verifyToken(req.headers['x-session'])
  if (session?.role === 'admin') return true
  return req.headers['x-admin-passcode'] === ADMIN_PASSCODE
}

const CORS_ORIGINS = (process.env.CORS_ORIGIN ?? '')
  .split(',')
  .map((item) => item.trim())
  .filter(Boolean)

function corsHeaders(req) {
  const origin = req.headers.origin ?? ''
  const headers = {
    'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Passcode',
    Vary: 'Origin',
  }
  if (CORS_ORIGINS.length === 0) {
    headers['Access-Control-Allow-Origin'] = '*'
  } else if (CORS_ORIGINS.includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin
  }
  return headers
}

function json(res, status, payload, req) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    ...corsHeaders(req ?? res.__req ?? { headers: {} }),
  })
  res.end(JSON.stringify(payload))
}

async function readBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) {
      throw Object.assign(new Error('请求体太大'), { status: 413 })
    }
    chunks.push(chunk)
  }
  if (chunks.length === 0) return null
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw Object.assign(new Error('请求体不是合法 JSON'), { status: 400 })
  }
}

const toIso = (value) => (value ? new Date(value).toISOString() : null)

/** node-postgres 不认识自定义 enum[] 的 OID，会返回 `{a,b}` 字符串 */
const toArray = (value) => {
  if (Array.isArray(value)) return value
  if (typeof value !== 'string') return []
  const inner = value.replace(/^\{|\}$/g, '').trim()
  return inner ? inner.split(',').map((s) => s.replace(/^"|"$/g, '').trim()).filter(Boolean) : []
}

function mapParticipant(row) {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    cohort: String(row.cohort),
    program: row.program,
    title: row.title,
    company: row.company,
    companyStage: row.company_stage,
    isFounder: row.is_founder,
    hasStartupIdea: row.has_startup_idea,
    startupIdeaNote: row.startup_idea_note,
    city: row.city,
    industry: row.industry,
    keywords: toArray(row.keywords),
    interests: {
      bizCollab: toArray(row.biz_collab),
      bizEvent: toArray(row.biz_event),
      socialCollab: toArray(row.social_collab),
      socialEvent: toArray(row.social_event),
    },
    needTypes: toArray(row.need_types),
    needText: row.need_text,
    contact: row.contact,
    email: row.email ?? '',
    wechat: row.wechat ?? '',
    consent: {
      publishIndustry: row.publish_industry,
      publishCompany: row.publish_company,
      publishContact: row.publish_contact,
    },
    contrib: { types: toArray(row.contrib_types), form: row.contrib_form ?? '', note: row.contrib_note },
    kids: row.kids,
    dietary: row.dietary,
    registeredAt: toIso(row.registered_at),
    checkedInAt: toIso(row.checked_in_at),
    status: row.status ?? 'confirmed',
  }
}

async function loadSnapshot(slug) {
  const eventResult = await pool.query('select * from events where slug = $1', [slug])
  const event = eventResult.rows[0]
  if (!event) return null

  const [participants, needs, suggestions, ledger, extras, directoryRow] = await Promise.all([
    pool.query('select * from participants where event_id = $1 order by code', [event.id]),
    pool.query(
      `select n.*, coalesce(array_agg(h.helper) filter (where h.helper is not null), '{}') as helpers
         from needs n left join need_helpers h on h.need_id = n.id
        where n.event_id = $1 group by n.id order by n.created_at desc`,
      [event.id],
    ),
    pool.query(
      `select s.*, coalesce(count(v.voter_token), 0)::int as votes
         from suggestions s left join suggestion_votes v on v.suggestion_id = s.id
        where s.event_id = $1 group by s.id order by s.created_at desc`,
      [event.id],
    ),
    pool.query('select * from ledger where event_id = $1 order by entry_date desc, created_at desc', [event.id]),
    pool.query('select data from event_extras where event_slug = $1', [slug]),
    pool.query('select data from people order by updated_at desc'),
  ])

  const extra = extras.rows[0]?.data ?? {}
  // 校友名录是跨活动的，单独一张表
  const directoryPeople = directoryRow.rows.map((row) => row.data)

  return {
    version: 3,
    demo: false,
    rev: Number(event.rev),
    settings: {
      ...(extra.settings ?? {}),
      eventName: event.name,
      eventDate: new Date(event.starts_at).toISOString().slice(0, 10),
      venue: event.venue,
      tables: event.tables,
      seatsPerTable: event.seats_per_table,
      rounds: event.rounds,
      capacity: event.capacity,
    },
    people: directoryPeople,
    events: extra.events ?? [],
    feedback: extra.feedback ?? [],
    sponsors: extra.sponsors ?? [],
    notifications: extra.notifications ?? [],
    participants: participants.rows.map(mapParticipant),
    needs: needs.rows.map((row) => ({
      id: row.id,
      authorId: row.author_id,
      authorName: row.author_name,
      type: row.type,
      text: row.body,
      contact: row.contact,
      createdAt: toIso(row.created_at),
      helpers: toArray(row.helpers),
    })),
    suggestions: suggestions.rows.map((row) => ({
      id: row.id,
      cat: row.category,
      text: row.body,
      author: row.author_name,
      anonymous: row.anonymous,
      createdAt: toIso(row.created_at),
      votes: row.votes,
      status: row.status,
      reply: row.reply,
      repliedAt: toIso(row.replied_at),
    })),
    ledger: ledger.rows.map((row) => ({
      id: row.id,
      date: row.entry_date.toISOString().slice(0, 10),
      category: row.category,
      direction: row.direction,
      amount: Number(row.amount),
      note: row.note,
      createdBy: row.created_by,
      createdAt: toIso(row.created_at),
    })),
  }
}

const PARTICIPANT_INSERT = `
insert into participants (
  event_id, code, name, cohort, program, title, company, company_stage,
  is_founder, has_startup_idea, startup_idea_note, city, industry, keywords,
  biz_collab, biz_event, social_collab, social_event,
  need_types, need_text, contact, email, wechat, publish_industry, publish_company, publish_contact,
  contrib_types, contrib_form, contrib_note, kids, dietary, registered_at, checked_in_at, status
) values (
  $1,$2,$3,$4,$5,$6,$7,$8,
  $9,$10,$11,$12,$13,$14,
  $15,$16,$17,$18,
  $19::need_type_t[],$20,$21,$22,$23,$24,$25,$26,
  $27::contrib_type_t[],$28,$29,$30,$31,$32,$33,$34
)`

function participantParams(eventId, p, code) {
  return [
    eventId, code, p.name, Number(p.cohort), p.program ?? '', p.title ?? '', p.company ?? '',
    p.companyStage ?? '大型企业', Boolean(p.isFounder), Boolean(p.hasStartupIdea), p.startupIdeaNote ?? '',
    p.city ?? '', p.industry, p.keywords ?? [],
    p.interests?.bizCollab ?? [], p.interests?.bizEvent ?? [],
    p.interests?.socialCollab ?? [], p.interests?.socialEvent ?? [],
    p.needTypes ?? [], p.needText ?? '', p.contact ?? '', p.email ?? '', p.wechat ?? '',
    p.consent?.publishIndustry ?? true, p.consent?.publishCompany ?? true, p.consent?.publishContact ?? false,
    p.contrib?.types ?? [], p.contrib?.form ? p.contrib.form : null, p.contrib?.note ?? '',
    p.kids ?? 0, p.dietary ?? '', p.registeredAt ?? new Date().toISOString(), p.checkedInAt ?? null,
    p.status ?? 'pending',
  ]
}

async function replaceSnapshot(client, slug, snapshot) {
  const settings = snapshot.settings ?? {}
  // 日期缺失会让 timestamp 解析炸成 500，这里退回今天
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(settings.eventDate ?? ''))
    ? settings.eventDate
    : new Date().toISOString().slice(0, 10)
  const startedAt = `${date}T13:30:00+08:00`

  const eventRow = await client.query(
    `insert into events (slug, name, starts_at, venue, tables, seats_per_table, rounds, capacity)
     values ($1,$2,$3,$4,$5,$6,$7,$8)
     on conflict (slug) do update set
       name = excluded.name, starts_at = excluded.starts_at, venue = excluded.venue,
       tables = excluded.tables, seats_per_table = excluded.seats_per_table,
       rounds = excluded.rounds, capacity = excluded.capacity
     returning id, rev`,
    [slug, settings.eventName ?? '未命名活动', startedAt, settings.venue ?? '', settings.tables ?? 6, settings.seatsPerTable ?? 4, settings.rounds ?? 3, settings.capacity ?? 160],
  )
  const eventId = eventRow.rows[0].id
  const currentRev = Number(eventRow.rows[0].rev)
  const expectedRev = Number(snapshot.rev ?? 0)

  // 乐观锁：库里已经被别人改过 → 拒绝这次写入
  if (expectedRev !== currentRev) {
    const error = new Error(`commit conflict: expected rev ${expectedRev}, actual ${currentRev}`)
    error.status = 409
    throw error
  }

  await client.query('delete from ledger where event_id = $1', [eventId])
  await client.query('delete from suggestions where event_id = $1', [eventId])
  await client.query('delete from needs where event_id = $1', [eventId])
  await client.query('delete from participants where event_id = $1', [eventId])

  for (const p of snapshot.participants) {
    await client.query(PARTICIPANT_INSERT, participantParams(eventId, p, p.code))
  }

  const idRows = await client.query('select id, code from participants where event_id = $1', [eventId])
  const idByCode = new Map(idRows.rows.map((row) => [row.code, row.id]))

  for (const need of snapshot.needs) {
    const authorCode = snapshot.participants.find((p) => p.id === need.authorId)?.code
    const inserted = await client.query(
      `insert into needs (event_id, author_id, author_name, type, body, contact, created_at)
       values ($1,$2,$3,$4,$5,$6,$7) returning id`,
      [eventId, authorCode ? idByCode.get(authorCode) ?? null : null, need.authorName, need.type, need.text, need.contact ?? '', need.createdAt],
    )
    for (const helper of need.helpers ?? []) {
      await client.query('insert into need_helpers (need_id, helper) values ($1,$2) on conflict do nothing', [inserted.rows[0].id, helper])
    }
  }

  for (const suggestion of snapshot.suggestions) {
    const inserted = await client.query(
      `insert into suggestions (event_id, category, body, author_name, anonymous, status, reply, replied_at, created_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`,
      [eventId, suggestion.cat, suggestion.text, suggestion.anonymous ? '' : suggestion.author ?? '',
        suggestion.anonymous, suggestion.status, suggestion.reply ?? '', suggestion.repliedAt ?? null, suggestion.createdAt],
    )
    for (let i = 0; i < (suggestion.votes ?? 0); i += 1) {
      await client.query('insert into suggestion_votes (suggestion_id, voter_token) values ($1,$2) on conflict do nothing', [inserted.rows[0].id, `snapshot:${i}`])
    }
  }

  for (const entry of snapshot.ledger ?? []) {
    await client.query(
      `insert into ledger (event_id, entry_date, direction, category, amount, note, created_by, created_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [eventId, entry.date, entry.direction, entry.category, entry.amount, entry.note ?? '', entry.createdBy ?? '', entry.createdAt ?? new Date().toISOString()],
    )
  }

  // 只有客户端显式带了 people 才覆盖名录；旧缓存的前端不带这个字段，不能把名录清空
  if (Array.isArray(snapshot.people)) {
    await client.query('delete from people')
    const rows = snapshot.people
    for (let start = 0; start < rows.length; start += 100) {
      const chunk = rows.slice(start, start + 100)
      const values = []
      const placeholders = chunk.map((person, index) => {
        values.push(person.id, JSON.stringify(person))
        return `($${index * 2 + 1}, $${index * 2 + 2}::jsonb)`
      })
      await client.query(
        `insert into people (id, data) values ${placeholders.join(',')}
         on conflict (id) do update set data = excluded.data`,
        values,
      )
    }
  }

  await client.query(
    `insert into event_extras (event_slug, data, updated_at)
     values ($1, $2::jsonb, now())
     on conflict (event_slug) do update set data = excluded.data, updated_at = now()`,
    [
      slug,
      JSON.stringify({
        // 列上没有的 settings 字段（英文活动名、英文地点…）存这里，避免每次读写丢掉
        settings: snapshot.settings ?? {},
        events: snapshot.events ?? [],
        feedback: snapshot.feedback ?? [],
        sponsors: snapshot.sponsors ?? [],
        notifications: snapshot.notifications ?? [],
      }),
    ],
  )

  // 快照里带着显式编号（L-001…），必须把序列推到最后，否则新报名会撞号
  const maxSeq = snapshot.participants.reduce((max, p) => {
    const n = Number(String(p.code ?? '').replace(/\D/g, ''))
    return Number.isFinite(n) && n > max ? n : max
  }, 0)
  await client.query('update events set rev = rev + 1, code_seq = greatest(code_seq, $2) where id = $1', [eventId, maxSeq])
  return eventId
}


/* ---------------------- 活动链接导入 ---------------------- */
import { importFromUrl, ImportError, supportedPlatforms } from './importers/index.mjs'
import { applyOps } from './patch.mjs'
import { canonicalParticipant } from './canonical.mjs'
import { issueToken, verifyToken } from './session.mjs'

export async function handleRequest(req, res) {
  res.__req = req
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`)
  const rawSlug = url.searchParams.get('event')
  const slug = rawSlug === null || rawSlug === '' ? DEFAULT_EVENT : rawSlug
  if (!/^[a-z0-9-]{1,40}$/i.test(slug)) {
    json(res, 400, { error: 'event 参数不合法（只允许字母数字和横线）' })
    return
  }

  if (req.method === 'OPTIONS') {
    res.writeHead(204, corsHeaders(req))
    res.end()
    return
  }

  try {
    if (url.pathname === '/api/events' && req.method === 'GET') {
      // 头部活动切换器要看到「所有活动」，不能只看当前快照里的 events 数组
      const rows = await pool.query(
        `select e.slug, e.name, e.starts_at, e.venue, e.capacity, x.data->'settings' as settings
           from events e left join event_extras x on x.event_slug = e.slug
          order by e.starts_at asc`,
      )
      json(res, 200, {
        events: rows.rows.map((row) => ({
          slug: row.slug,
          name: row.name,
          nameEn: row.settings?.eventNameEn ?? '',
          date: new Date(row.starts_at).toISOString().slice(0, 10),
          venue: row.venue,
          venueEn: row.settings?.venueEn ?? '',
          capacity: row.capacity,
        })),
      })
      return
    }

    if (url.pathname === '/api/health') {
      const { rows } = await pool.query('select 1 as ok')
      json(res, 200, { ok: rows[0].ok === 1 })
      return
    }

    if (url.pathname === '/api/snapshot' && req.method === 'GET') {
      json(res, 200, { event: slug, snapshot: await loadSnapshot(slug) })
      return
    }

    const requiresAdmin =
      (url.pathname === '/api/snapshot' && req.method === 'PUT') ||
      (url.pathname === '/api/import-url' && req.method === 'POST')
    if (requiresAdmin && !isAdminRequest(req)) {
      return json(res, 401, { error: '需要管理员口令', needsPasscode: true })
    }

    if (url.pathname === '/api/snapshot' && req.method === 'PUT') {
      const snapshot = await readBody(req)
      if (!snapshot?.participants) return json(res, 400, { error: 'snapshot.participants is required' })
      const client = await pool.connect()
      try {
        await client.query('begin')
        await replaceSnapshot(client, slug, snapshot)
        await client.query('commit')
      } catch (error) {
        await client.query('rollback')
        if (error.status === 409) return json(res, 409, { error: error.message, conflict: true })
        throw error
      } finally {
        client.release()
      }
      json(res, 200, { ok: true, event: slug })
      return
    }

    /** 并发安全的报名：编号由数据库行锁分配，容量在事务内判断 */
    if (url.pathname === '/api/register' && req.method === 'POST') {
      const payload = await readBody(req)
      if (!payload?.name) return json(res, 400, { error: 'name is required' })
      // 届别容忍 08 / 2012级 这类写法，和客户端保持一致的规范化
      if (typeof payload.cohort === 'string') {
        const digits = payload.cohort.replace(/\D/g, '')
        payload.cohort = digits.length === 2 ? `20${digits}` : digits
      }
      // 数据库有 not null / check 约束，缺字段会变成 500；这里先挡成 400
      const cohort = Number(payload.cohort)
      if (!Number.isInteger(cohort) || cohort < 1950 || cohort > 2100) {
        return json(res, 400, { error: 'cohort 必须是 1950–2100 的年份' })
      }
      if (!payload.industry) return json(res, 400, { error: 'industry is required' })
      const client = await pool.connect()
      try {
        await client.query('begin')
        const eventRow = await client.query('select id, capacity from events where slug = $1 for update', [slug])
        const event = eventRow.rows[0]
        if (!event) {
          await client.query('rollback')
          return json(res, 404, { error: 'event not found' })
        }
        const takenRow = await client.query(
          `select count(*)::int as taken from participants
            where event_id = $1 and status in ('pending','confirmed','waitlisted')`,
          [event.id],
        )
        const full = takenRow.rows[0].taken >= event.capacity
        const codeRow = await client.query('select next_participant_code($1) as code', [event.id])
        const normalized = canonicalParticipant(payload)
        const inserted = await client.query(
          PARTICIPANT_INSERT + ' returning *',
          participantParams(event.id, { ...normalized, status: full ? 'waitlisted' : 'pending' }, codeRow.rows[0].code),
        )
        // 需求墙的帖子在同一个事务里建，客户端就不用再写一次快照
        const needText = String(payload.needText ?? '').trim()
        const needTypes = Array.isArray(payload.needTypes) ? payload.needTypes : []
        if (needText && needTypes.length > 0) {
          await client.query(
            `insert into needs (event_id, author_id, author_name, type, body, contact)
             values ($1, $2, $3, $4, $5, $6)`,
            [event.id, inserted.rows[0].id, payload.name, needTypes[0], needText, payload.contact ?? ''],
          )
        }
        // 写进跨活动名录：下次报名（哪怕换一场活动）都能搜到自己，不用重填
        const personId = String(payload.wechat || payload.email || inserted.rows[0].code)
        await client.query(
          `insert into people (id, data) values ($1, $2::jsonb)
           on conflict (id) do update set data = people.data || excluded.data, updated_at = now()`,
          [
            personId,
            JSON.stringify({
              id: personId,
              name: normalized.name,
              alias: '',
              cohort: normalized.cohort,
              wechat: normalized.wechat ?? '',
              email: normalized.email ?? '',
              company: normalized.company ?? '',
              title: normalized.title ?? '',
              program: normalized.program ?? '',
              city: normalized.city ?? '',
              industry: normalized.industry ?? '',
              keywords: normalized.keywords ?? [],
              interests: normalized.interests ?? { bizCollab: [], bizEvent: [], socialCollab: [], socialEvent: [] },
              needTypes: normalized.needTypes ?? [],
              needText: normalized.needText ?? '',
              contrib: normalized.contrib ?? { types: [], form: '', note: '' },
              contact: normalized.contact ?? '',
              consent: normalized.consent ?? { publishIndustry: true, publishCompany: true, publishContact: false },
              claimedAt: new Date().toISOString(),
              source: 'registration',
            }),
          ],
        )

        await client.query('update events set rev = rev + 1 where id = $1', [event.id])
        await client.query('commit')
        json(res, 201, { participant: mapParticipant(inserted.rows[0]) })
      } catch (error) {
        await client.query('rollback')
        // 枚举值不合法（行业/阶段/需求类型）属于客户端错误
        if (error?.code === '22P02') {
          return json(res, 400, { error: '字段值不在允许范围内（请用界面里的选项）' })
        }
        throw error
      } finally {
        client.release()
      }
      return
    }

    if (url.pathname === '/api/email' && req.method === 'POST') {
      const payload = await readBody(req)
      const apiKey = process.env.RESEND_API_KEY
      if (!apiKey) return json(res, 200, { ok: false, delivered: false, reason: 'RESEND_API_KEY 未配置' })
      if (!payload?.to) return json(res, 400, { error: 'to is required' })

      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          from: process.env.MAIL_FROM ?? 'onboarding@resend.dev',
          to: [payload.to],
          subject: payload.subject ?? '校友会通知',
          html: payload.html ?? '',
        }),
      })
      const raw = await response.text()
      if (!response.ok) {
        console.error('[resend]', response.status, raw)
        let reason = `Resend ${response.status}`
        try {
          const parsed = JSON.parse(raw)
          reason = parsed.message ?? parsed.error?.message ?? reason
        } catch {
          reason = raw.slice(0, 200) || reason
        }
        // 最常见的原因：域名没验证 / 发件人不在已验证域名下 / Key 无效
        json(res, 502, { ok: false, delivered: false, reason })
        return
      }
      json(res, 200, { ok: true, delivered: true })
      return
    }

    if (url.pathname === '/api/login' && req.method === 'POST') {
      const body = await readBody(req)
      if (body?.passcode === ADMIN_PASSCODE) {
        const { token, expiresAt } = issueToken()
        json(res, 200, { ok: true, token, expiresAt })
      } else {
        json(res, 401, { ok: false, error: '口令不对' })
      }
      return
    }

    if (url.pathname === '/api/patch' && req.method === 'POST') {
      const body = await readBody(req)
      if (!body || !Array.isArray(body.ops)) {
        return json(res, 400, { error: 'ops 必须是数组' })
      }
      const client = await pool.connect()
      try {
        await client.query('begin')
        const eventRow = await client.query('select id, rev from events where slug = $1 for update', [slug])
        const event = eventRow.rows[0]
        if (!event) {
          await client.query('rollback')
          return json(res, 404, { error: 'event not found' })
        }
        const currentRev = Number(event.rev)
        if (typeof body.rev === 'number' && body.rev !== currentRev) {
          await client.query('rollback')
          return json(res, 409, { error: `commit conflict: expected rev ${body.rev}, actual ${currentRev}`, conflict: true })
        }

        // 空操作直接返回，不涨 rev
        if (body.ops.length === 0) {
          await client.query('commit')
          return json(res, 200, { ok: true, rev: currentRev, applied: 0 })
        }

        // 口令分级：校友能改自己的资料/需求、能追加通知日志，其余需要管理员口令
        const authed = isAdminRequest(req)
        if (!authed) {
          const extrasRow = await client.query('select data from event_extras where event_slug = $1', [slug])
          const currentExtras = extrasRow.rows[0]?.data ?? {}
          const same = (a, b) => JSON.stringify(a ?? []) === JSON.stringify(b ?? [])

          const allowed = body.ops.every((op) => {
            if (op.entity === 'person' || op.entity === 'need') return true
            if (op.entity === 'participant' && op.action === 'upsert') return true
            // 通知日志：只允许追加，不能改赞助或反馈
            if (op.entity === 'extras') {
              return same(op.data?.sponsors, currentExtras.sponsors) && same(op.data?.feedback, currentExtras.feedback)
            }
            return false
          })
          if (!allowed) {
            await client.query('rollback')
            return json(res, 401, { error: '这个操作需要管理员口令', needsPasscode: true })
          }
        }

        await applyOps(client, event.id, slug, body.ops, { limited: !authed })
        await client.query('update events set rev = rev + 1 where id = $1', [event.id])
        await client.query('commit')
        json(res, 200, { ok: true, rev: currentRev + 1, applied: body.ops.length })
      } catch (error) {
        await client.query('rollback')
        throw error
      } finally {
        client.release()
      }
      return
    }

    if (url.pathname === '/api/import-url' && req.method === 'POST') {
      const payload = await readBody(req)
      if (!payload?.url) return json(res, 400, { error: 'url is required' })
      try {
        const { adapter, draft } = await importFromUrl(payload.url)
        json(res, 200, { ok: true, adapter, draft })
      } catch (error) {
        if (error instanceof ImportError) {
          return json(res, error.code === 'unsupported' ? 422 : 400, {
            ok: false,
            error: error.message,
            code: error.code,
            supported: supportedPlatforms(),
          })
        }
        json(res, 422, { ok: false, error: String(error?.message ?? error) })
      }
      return
    }

    if (url.pathname === '/api/import-platforms' && req.method === 'GET') {
      json(res, 200, { ok: true, platforms: supportedPlatforms() })
      return
    }

    if (url.pathname === '/api/notify' && req.method === 'POST') {
      const payload = await readBody(req)
      const webhook = process.env.WECOM_WEBHOOK
      if (!webhook) return json(res, 200, { ok: true, delivered: false, reason: 'WECOM_WEBHOOK 未配置，仅记录日志' })
      const response = await fetch(webhook, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          msgtype: 'markdown',
          markdown: { content: `**${payload?.title ?? '校友会通知'}**\n${payload?.body ?? ''}` },
        }),
      })
      json(res, response.ok ? 200 : 502, { ok: response.ok, delivered: response.ok })
      return
    }

    json(res, 404, { error: 'not found' })
  } catch (error) {
    const status = Number(error?.status)
    if (status >= 400 && status < 500) {
      // 客户端错误（JSON 坏了、请求体太大）不算服务端故障，不刷错误日志
      json(res, status, { error: String(error?.message ?? error) })
      return
    }
    console.error('[api]', error)
    json(res, 500, { error: '服务器开小差了，请稍后重试' })
  }
}

// 只有「直接运行这个文件」时才监听端口；
// 被 api/[...path].mjs import 时（Vercel / 测试）不监听。
const isEntryPoint = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href
if (isEntryPoint) {
  const server = createServer(handleRequest)
  server.listen(PORT, () => {
    console.log(`[api] listening on http://localhost:${PORT}`)
  })
}

export default handleRequest
