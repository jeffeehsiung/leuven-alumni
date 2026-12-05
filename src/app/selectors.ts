/**
 * 派生数据（Selectors）。
 *
 * 所有"从快照算出来"的东西都放这里，页面只做渲染。
 * 索引一律用 Map：按 id / 行业查找 O(1)，而不是每次 filter 一遍 O(N)。
 */
import type { Industry } from '../domain/config'
import type { AppSnapshot, Participant } from '../domain/models'

/** 只有已确认的校友才进入名帖墙、匹配与换桌 */
export function confirmedParticipants(participants: readonly Participant[]): readonly Participant[] {
  return participants.filter((person) => person.status === 'confirmed')
}

export function pendingParticipants(participants: readonly Participant[]): readonly Participant[] {
  return participants.filter((person) => person.status === 'pending')
}

export interface DerivedIndexes {
  readonly byId: ReadonlyMap<string, Participant>
  readonly byIndustry: ReadonlyMap<Industry, readonly Participant[]>
}

/** 时间 O(N)，空间 O(N) */
export function buildIndexes(participants: readonly Participant[]): DerivedIndexes {
  const byId = new Map<string, Participant>()
  const byIndustry = new Map<Industry, Participant[]>()

  for (const person of participants) {
    byId.set(person.id, person)
    const bucket = byIndustry.get(person.industry)
    if (bucket) bucket.push(person)
    else byIndustry.set(person.industry, [person])
  }

  return { byId, byIndustry }
}

export interface IndustryBucket {
  readonly industry: Industry
  readonly count: number
}

/** 时间 O(N + K log K)，空间 O(K)，K = 行业种类数（≤ 12） */
export function industryDistribution(participants: readonly Participant[]): readonly IndustryBucket[] {
  const counts = new Map<Industry, number>()
  for (const person of participants) {
    counts.set(person.industry, (counts.get(person.industry) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([industry, count]) => ({ industry, count }))
    .sort((a, b) => b.count - a.count || a.industry.localeCompare(b.industry))
}

export interface DashboardStats {
  readonly registered: number
  readonly checkedIn: number
  readonly checkInRate: number
  readonly kids: number
  readonly industryCount: number
  readonly needCount: number
  readonly helperCount: number
  readonly contributingCount: number
  readonly contactableCount: number
  readonly suggestionCount: number
  readonly pendingReplyCount: number
  readonly taggedCount: number
  readonly pendingCount: number
  readonly confirmedCount: number
}

/** 时间 O(N + M)，空间 O(1) */
export function computeStats(snapshot: AppSnapshot): DashboardStats {
  const { participants, needs, suggestions } = snapshot
  let checkedIn = 0
  let kids = 0
  let contributing = 0
  let contactable = 0
  let tagged = 0
  let pending = 0
  let confirmed = 0
  const industries = new Set<string>()

  for (const person of participants) {
    if (person.checkedInAt) checkedIn += 1
    kids += person.kids
    if (person.contrib.types.length > 0) contributing += 1
    if (person.consent.publishContact && person.contact) contactable += 1
    if (person.industry && person.keywords.length > 0) tagged += 1
    if (person.status === 'pending') pending += 1
    if (person.status === 'confirmed') confirmed += 1
    industries.add(person.industry)
  }

  let helpers = 0
  for (const need of needs) helpers += need.helpers.length

  return {
    registered: participants.length,
    checkedIn,
    checkInRate: participants.length === 0 ? 0 : Math.round((checkedIn / participants.length) * 100),
    kids,
    industryCount: industries.size,
    needCount: needs.length,
    helperCount: helpers,
    contributingCount: contributing,
    contactableCount: contactable,
    suggestionCount: suggestions.length,
    pendingReplyCount: suggestions.filter((s) => !s.reply).length,
    taggedCount: tagged,
    pendingCount: pending,
    confirmedCount: confirmed,
  }
}

export interface CapacityInfo {
  readonly capacity: number
  readonly taken: number
  readonly confirmed: number
  readonly waitlisted: number
  readonly remaining: number
  readonly full: boolean
}

/** 时间 O(N) */
export function capacityInfo(snapshot: AppSnapshot): CapacityInfo {
  const capacity = snapshot.settings.capacity
  const confirmed = snapshot.participants.filter((p) => p.status === 'confirmed').length
  const waitlisted = snapshot.participants.filter((p) => p.status === 'waitlisted').length
  const taken = snapshot.participants.filter(
    (p) => p.status === 'pending' || p.status === 'confirmed' || p.status === 'waitlisted',
  ).length
  return {
    capacity,
    taken,
    confirmed,
    waitlisted,
    remaining: Math.max(0, capacity - taken),
    full: taken >= capacity,
  }
}

export interface LedgerSummary {
  readonly income: number
  readonly expense: number
  readonly balance: number
  readonly byCategory: ReadonlyArray<{ category: string; income: number; expense: number }>
}

/** 时间 O(E + C)，空间 O(C) */
export function ledgerSummary(entries: AppSnapshot['ledger']): LedgerSummary {
  let income = 0
  let expense = 0
  const map = new Map<string, { income: number; expense: number }>()
  for (const entry of entries) {
    const bucket = map.get(entry.category) ?? { income: 0, expense: 0 }
    if (entry.direction === 'income') {
      income += entry.amount
      bucket.income += entry.amount
    } else {
      expense += entry.amount
      bucket.expense += entry.amount
    }
    map.set(entry.category, bucket)
  }
  return {
    income,
    expense,
    balance: income - expense,
    byCategory: [...map.entries()].map(([category, value]) => ({ category, ...value })),
  }
}
