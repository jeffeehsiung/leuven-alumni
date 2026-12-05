/**
 * 行级写入：只处理变化的实体，O(变更数) 而不是 O(总行数)。
 *
 * 每个 op：
 *   { entity: 'participant'|'need'|'suggestion'|'ledger'|'person'|'event',
 *     action: 'upsert'|'delete', id, data? }
 *   { entity: 'settings', data }
 *   { entity: 'extras', data: { feedback, sponsors, notifications } }
 */

const PARTICIPANT_COLUMNS = [
  'id', 'event_id', 'code', 'name', 'cohort', 'program', 'title', 'company', 'company_stage',
  'is_founder', 'has_startup_idea', 'startup_idea_note', 'city', 'industry', 'keywords',
  'biz_collab', 'biz_event', 'social_collab', 'social_event',
  'need_types', 'need_text', 'contact', 'email', 'wechat',
  'publish_industry', 'publish_company', 'publish_contact',
  'contrib_types', 'contrib_form', 'contrib_note', 'kids', 'dietary',
  'registered_at', 'checked_in_at', 'status',
]

const NEED_COLUMNS = ['id', 'event_id', 'author_id', 'author_name', 'type', 'body', 'contact', 'created_at']
const LEDGER_COLUMNS = ['id', 'event_id', 'entry_date', 'direction', 'category', 'amount', 'note', 'created_by', 'created_at']
const SUGGESTION_COLUMNS = [
  'id', 'event_id', 'category', 'body', 'author_name', 'anonymous', 'status', 'reply', 'replied_at', 'created_at',
]

const upsertSql = (table, columns) =>
  `insert into ${table} (${columns.join(', ')}) values (${columns.map((_, i) => `$${i + 1}`).join(', ')})
   on conflict (id) do update set ${columns
     .filter((column) => column !== 'id')
     .map((column) => `${column} = excluded.${column}`)
     .join(', ')}`

const toIso = (value) => (value ? new Date(value).toISOString() : null)

function participantValues(eventId, person) {
  return [
    person.id, eventId, person.code, person.name, Number(person.cohort), person.program ?? '',
    person.title ?? '', person.company ?? '', person.companyStage ?? '大型企业',
    Boolean(person.isFounder), Boolean(person.hasStartupIdea), person.startupIdeaNote ?? '',
    person.city ?? '', person.industry, person.keywords ?? [],
    person.interests?.bizCollab ?? [], person.interests?.bizEvent ?? [],
    person.interests?.socialCollab ?? [], person.interests?.socialEvent ?? [],
    person.needTypes ?? [], person.needText ?? '', person.contact ?? '', person.email ?? '',
    person.wechat ?? '', person.consent?.publishIndustry ?? true,
    person.consent?.publishCompany ?? true, person.consent?.publishContact ?? false,
    person.contrib?.types ?? [], person.contrib?.form || null, person.contrib?.note ?? '',
    person.kids ?? 0, person.dietary ?? '', person.registeredAt ?? new Date().toISOString(),
    person.checkedInAt ?? null, person.status ?? 'pending',
  ]
}

import { canonicalParticipant } from './canonical.mjs'

const CHUNK = 100

/** 多行 upsert：1000 次单行写 → 10 次批量写 */
async function batchUpsert(client, table, columns, rows) {
  if (rows.length === 0) return
  for (let start = 0; start < rows.length; start += CHUNK) {
    const chunk = rows.slice(start, start + CHUNK)
    const width = columns.length
    const values = []
    const placeholders = chunk.map((row, rowIndex) => {
      const parts = row.map((_, colIndex) => `$${rowIndex * width + colIndex + 1}`)
      values.push(...row)
      return `(${parts.join(',')})`
    })
    await client.query(
      `${upsertSql(table, columns).replace(/values \([^)]*\)/, `values ${placeholders.join(',')}`)}`,
      values,
    )
  }
}

export async function applyOps(client, eventId, slug, ops, options = {}) {
  const limited = options.limited === true
  // 先按「实体 + 动作」分组，能批量的批量
  const groups = new Map()
  for (const op of ops) {
    const key = `${op.entity}:${op.action}`
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(op)
  }

  let participantUpserts = (groups.get('participant:upsert') ?? []).map((op) =>
    participantValues(eventId, canonicalParticipant(op.data)),
  )

  // 无口令的写入只允许改「自己的资料」，状态与编号一律沿用数据库里的值，
  // 防止校友自己把自己改成「已确认」。
  if (limited && participantUpserts.length > 0) {
    const ids = participantUpserts.map((row) => row[0])
    const existing = await client.query(
      'select id, code, status, registered_at, checked_in_at from participants where event_id = $1 and id = any($2::uuid[])',
      [eventId, ids],
    )
    const byId = new Map(existing.rows.map((row) => [row.id, row]))
    participantUpserts = participantUpserts.map((row) => {
      const current = byId.get(row[0])
      if (!current) return row
      const copy = [...row]
      copy[2] = current.code            // code
      copy[32] = current.registered_at  // registered_at
      copy[33] = current.checked_in_at  // checked_in_at
      copy[34] = current.status         // status
      return copy
    })
  }
  if (participantUpserts.length > 0) {
    await batchUpsert(client, 'participants', PARTICIPANT_COLUMNS, participantUpserts)
  }
  const participantDeletes = groups.get('participant:delete') ?? []
  if (participantDeletes.length > 0) {
    await client.query(
      `delete from participants where event_id = $1 and id = any($2::uuid[])`,
      [eventId, participantDeletes.map((op) => op.id)],
    )
  }

  const personUpserts = (groups.get('person:upsert') ?? []).map((op) => [op.id, JSON.stringify(op.data)])
  if (personUpserts.length > 0) {
    await batchUpsert(client, 'people', ['id', 'data'], personUpserts)
  }
  const personDeletes = groups.get('person:delete') ?? []
  if (personDeletes.length > 0) {
    await client.query('delete from people where id = any($1::text[])', [personDeletes.map((op) => op.id)])
  }

  const ledgerUpserts = (groups.get('ledger:upsert') ?? []).map((op) => [
    op.data.id, eventId, op.data.date, op.data.direction, op.data.category,
    op.data.amount, op.data.note ?? '', op.data.createdBy ?? '', op.data.createdAt ?? new Date().toISOString(),
  ])
  if (ledgerUpserts.length > 0) {
    await batchUpsert(client, 'ledger', LEDGER_COLUMNS, ledgerUpserts)
  }
  const ledgerDeletes = groups.get('ledger:delete') ?? []
  if (ledgerDeletes.length > 0) {
    await client.query('delete from ledger where event_id = $1 and id = any($2::uuid[])', [eventId, ledgerDeletes.map((op) => op.id)])
  }

  const needUpserts = (groups.get('need:upsert') ?? []).map((op) => [
    op.data.id, eventId, op.data.authorId || null, op.data.authorName ?? '', op.data.type,
    op.data.text, op.data.contact ?? '', op.data.createdAt ?? new Date().toISOString(),
  ])
  if (needUpserts.length > 0) {
    await batchUpsert(client, 'needs', NEED_COLUMNS, needUpserts)
  }
  const needDeletes = groups.get('need:delete') ?? []
  if (needDeletes.length > 0) {
    await client.query('delete from needs where event_id = $1 and id = any($2::uuid[])', [eventId, needDeletes.map((op) => op.id)])
  }

  const suggestionUpserts = (groups.get('suggestion:upsert') ?? []).map((op) => [
    op.data.id, eventId, op.data.category, op.data.text,
    op.data.anonymous ? '' : op.data.authorName ?? '', Boolean(op.data.anonymous),
    op.data.status ?? '待处理', op.data.reply ?? '', toIso(op.data.repliedAt),
    op.data.createdAt ?? new Date().toISOString(),
  ])
  if (suggestionUpserts.length > 0) {
    await batchUpsert(client, 'suggestions', SUGGESTION_COLUMNS, suggestionUpserts)
  }
  const suggestionDeletes = groups.get('suggestion:delete') ?? []
  if (suggestionDeletes.length > 0) {
    await client.query('delete from suggestions where event_id = $1 and id = any($2::uuid[])', [eventId, suggestionDeletes.map((op) => op.id)])
  }

  // 活动列表存在 event_extras.data.events 里，是数组：必须读-改-写，
  // 否则新增一场会把其他活动冲掉。
  const eventOps = ops.filter((op) => op.entity === 'event')
  if (eventOps.length > 0) {
    const row = await client.query('select data from event_extras where event_slug = $1', [slug])
    const data = row.rows[0]?.data ?? {}
    let events = Array.isArray(data.events) ? [...data.events] : []
    for (const op of eventOps) {
      if (op.action === 'delete') {
        events = events.filter((event) => event.id !== op.id)
      } else {
        const index = events.findIndex((event) => event.id === op.data.id)
        if (index >= 0) events[index] = op.data
        else events.push(op.data)
      }
    }
    await client.query(
      `insert into event_extras (event_slug, data, updated_at)
       values ($1, jsonb_build_object('events', $2::jsonb), now())
       on conflict (event_slug) do update
         set data = coalesce(event_extras.data, '{}'::jsonb) || jsonb_build_object('events', $2::jsonb),
             updated_at = now()`,
      [slug, JSON.stringify(events)],
    )
  }

  // 剩下的（helpers / votes / settings / extras）逐条处理
  const rest = ops.filter((op) => ![
    'participant:upsert', 'participant:delete', 'person:upsert', 'person:delete',
    'ledger:upsert', 'ledger:delete', 'need:upsert', 'need:delete',
    'suggestion:upsert', 'suggestion:delete',
  ].includes(`${op.entity}:${op.action}`))
  for (const op of rest) {
    switch (op.entity) {
      case 'need': {
        // 批量插入已完成，这里只同步「我能帮」的名单
        if (op.action !== 'delete') {
          await client.query('delete from need_helpers where need_id = $1', [op.id])
          for (const helper of op.data.helpers ?? []) {
            await client.query('insert into need_helpers (need_id, helper) values ($1,$2) on conflict do nothing', [op.id, helper])
          }
        }
        break
      }
      case 'suggestion': {
        if (op.action !== 'delete') {
          await client.query('delete from suggestion_votes where suggestion_id = $1', [op.id])
          const votes = Array.isArray(op.data.votes) ? op.data.votes : []
          for (let index = 0; index < votes.length; index += 1) {
            await client.query(
              'insert into suggestion_votes (suggestion_id, voter_token) values ($1,$2) on conflict do nothing',
              [op.id, `snapshot:${index}`],
            )
          }
        }
        break
      }
      case 'person': {
        if (op.action === 'delete') {
          await client.query('delete from people where id = $1', [op.id])
        } else {
          await client.query(
            `insert into people (id, data, updated_at) values ($1, $2::jsonb, now())
             on conflict (id) do update set data = excluded.data, updated_at = now()`,
            [op.id, JSON.stringify(op.data)],
          )
        }
        break
      }
      case 'event': {
        // 不会走到这里：活动在下面统一做读-改-写
        break
      }
      case 'settings': {
        const settings = op.data
        await client.query(
          `update events set name = $2, starts_at = $3, venue = $4, tables = $5,
             seats_per_table = $6, rounds = $7, capacity = $8
           where id = $1`,
          [
            eventId, settings.eventName, `${settings.eventDate}T13:30:00+08:00`, settings.venue,
            settings.tables, settings.seatsPerTable, settings.rounds, settings.capacity,
          ],
        )
        break
      }
      case 'extras': {
        // 合并，不整体覆盖：events 和 extras 共用同一行
        await client.query(
          `insert into event_extras (event_slug, data, updated_at)
           values ($1, $2::jsonb, now())
           on conflict (event_slug) do update
             set data = coalesce(event_extras.data, '{}'::jsonb) || $2::jsonb,
                 updated_at = now()`,
          [slug, JSON.stringify(op.data)],
        )
        break
      }
      default:
        break
    }
  }
}
