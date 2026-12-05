/**
 * 存储迁移：把任意历史版本的数据"抬"到当前 schema。
 *
 * 原则：宁可丢弃演示数据重新种子化，也不要把半个对象塞进 UI 里炸掉。
 */
import { DEFAULT_EVENT, STORAGE } from '../domain/config'
import { canonicalTag, canonicalTags } from '../domain/canonical'
import type { AppSnapshot, EventSettings, Participant } from '../domain/models'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

/** 补齐后加的字段；返回 null 表示这条记录不可用 */
function normalizeParticipant(raw: unknown): Participant | null {
  if (!isRecord(raw)) return null
  if (typeof raw.id !== 'string' || typeof raw.name !== 'string') return null
  const contrib = isRecord(raw.contrib)
    ? {
        types: Array.isArray(raw.contrib.types) ? (raw.contrib.types as Participant['contrib']['types']) : [],
        form: typeof raw.contrib.form === 'string' ? (raw.contrib.form as Participant['contrib']['form']) : '',
        note: typeof raw.contrib.note === 'string' ? raw.contrib.note : '',
      }
    : { types: [], form: '' as const, note: '' }

  const interests = isRecord(raw.interests)
    ? {
        bizCollab: canonicalTags(asStringArray(raw.interests.bizCollab)),
        bizEvent: canonicalTags(asStringArray(raw.interests.bizEvent)),
        socialCollab: canonicalTags(asStringArray(raw.interests.socialCollab)),
        socialEvent: canonicalTags(asStringArray(raw.interests.socialEvent)),
      }
    : { bizCollab: [], bizEvent: [], socialCollab: [], socialEvent: [] }

  return {
    ...(raw as unknown as Participant),
    industry: canonicalTag(String(raw.industry ?? '')) as Participant['industry'],
    keywords: asStringArray(raw.keywords),
    needTypes: canonicalTags(asStringArray(raw.needTypes)) as Participant['needTypes'],
    status:
      raw.status === 'confirmed' || raw.status === 'rejected' ||
      raw.status === 'pending' || raw.status === 'waitlisted'
        ? (raw.status as Participant['status'])
        : 'confirmed',
    personId: typeof raw.personId === 'string' ? raw.personId : '',
    wechat: typeof raw.wechat === 'string' ? raw.wechat : '',
    title: typeof raw.title === 'string' ? raw.title : '',
    email: typeof raw.email === 'string' ? raw.email : '',
    companyStage: canonicalTag(typeof raw.companyStage === 'string' ? raw.companyStage : '') as Participant['companyStage'],
    isFounder: raw.isFounder === true,
    hasStartupIdea: raw.hasStartupIdea === true,
    startupIdeaNote: typeof raw.startupIdeaNote === 'string' ? raw.startupIdeaNote : '',
    interests,
    contrib,
  }
}

const asStringArray = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []

/** 名录条目：老版本没有 wechat，必须补上，否则 .trim() 会崩 */
function normalizePerson(raw: unknown): AppSnapshot['people'][number] | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.name !== 'string') return null
  return {
    ...(raw as unknown as AppSnapshot['people'][number]),
    alias: typeof raw.alias === 'string' ? raw.alias : '',
    wechat: typeof raw.wechat === 'string' ? raw.wechat : '',
    email: typeof raw.email === 'string' ? raw.email : '',
    contact: typeof raw.contact === 'string' ? raw.contact : '',
    keywords: asStringArray(raw.keywords),
    needTypes: Array.isArray(raw.needTypes) ? (raw.needTypes as AppSnapshot['people'][number]['needTypes']) : [],
    needText: typeof raw.needText === 'string' ? raw.needText : '',
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date(0).toISOString(),
    claimedAt: typeof raw.claimedAt === 'string' ? raw.claimedAt : '',
    source: raw.source === 'registration' ? 'registration' : 'import',
  }
}

/** 补齐活动后加的字段（老快照里没有 posterStyle） */
function normalizeEvent(raw: unknown): AppSnapshot['events'][number] | null {
  if (!isRecord(raw) || typeof raw.id !== 'string') return null
  return {
    ...(raw as unknown as AppSnapshot['events'][number]),
    posterStyle: typeof raw.posterStyle === 'string' ? raw.posterStyle : '',
    theme: typeof raw.theme === 'string' ? raw.theme : '',
    greeting: typeof raw.greeting === 'string' ? raw.greeting : '',
    checkInTime: typeof raw.checkInTime === 'string' ? raw.checkInTime : '',
    startTime: typeof raw.startTime === 'string' ? raw.startTime : '',
    endTime: typeof raw.endTime === 'string' ? raw.endTime : '',
    dressCode: typeof raw.dressCode === 'string' ? raw.dressCode : '',
    notes: typeof raw.notes === 'string' ? raw.notes : '',
  }
}

export function migrateSnapshot(raw: unknown, fallback: () => AppSnapshot): AppSnapshot {
  if (!isRecord(raw)) return fallback()
  if (!Array.isArray(raw.participants)) return fallback()

  // 演示数据没有包袱，直接刷新成最新版，避免用户看到旧演示
  if (raw.demo === true && !Array.isArray(raw.suggestions)) return fallback()

  const participants = raw.participants
    .map(normalizeParticipant)
    .filter((p): p is Participant => p !== null)

  const settings = {
    ...DEFAULT_EVENT,
    ...(isRecord(raw.settings) ? raw.settings : {}),
  } as EventSettings

  return {
    version: STORAGE.schemaVersion,
    demo: raw.demo === true,
    rev: typeof raw.rev === 'number' ? raw.rev : 0,
    ledger: Array.isArray(raw.ledger) ? (raw.ledger as AppSnapshot['ledger']) : [],
    events: Array.isArray(raw.events)
      ? raw.events
          .map(normalizeEvent)
          .filter((e): e is AppSnapshot['events'][number] => e !== null)
      : [],
    feedback: Array.isArray(raw.feedback) ? (raw.feedback as AppSnapshot['feedback']) : [],

    notifications: Array.isArray(raw.notifications)
      ? (raw.notifications as AppSnapshot['notifications'])
      : [],
    sponsors: Array.isArray(raw.sponsors)
      ? (raw.sponsors as AppSnapshot['sponsors']).map((item) => ({
          ...item,
          logoUrl: typeof item.logoUrl === 'string' ? item.logoUrl : '',
          status: item.status ?? 'new',
          followUpNote: item.followUpNote ?? '',
          updatedAt: item.updatedAt ?? item.createdAt,
        }))
      : [],
    people: Array.isArray(raw.people)
      ? raw.people.map(normalizePerson).filter((p): p is AppSnapshot['people'][number] => p !== null)
      : [],
    participants,
    needs: Array.isArray(raw.needs) ? (raw.needs as AppSnapshot['needs']) : [],
    suggestions: Array.isArray(raw.suggestions)
      ? (raw.suggestions as AppSnapshot['suggestions'])
      : [],
    settings,
  }
}
