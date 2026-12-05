import type { Participant } from './types'

export interface TableAssignment {
  table: number
  members: Participant[]
}

export interface RoundPlan {
  round: number
  tables: TableAssignment[]
}

function mulberry32(seed: number): () => number {
  let a = seed
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffle<T>(arr: T[], rand: () => number): T[] {
  const out = [...arr]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const tmp = out[i]
    out[i] = out[j]
    out[j] = tmp
  }
  return out
}

function pairKey(a: string, b: string): string {
  return a < b ? a + '|' + b : b + '|' + a
}

/**
 * 贪心分桌：每一轮都尽量避免「同行业扎堆」「同公司同桌」「与已见过的人重复」。
 * 代价函数越小越好；随机构造顺序 + 随机抖动，避免每轮完全一样。
 */
export function buildSeating(
  people: Participant[],
  tableCount: number,
  seatsPerTable: number,
  rounds: number,
): RoundPlan[] {
  if (people.length === 0 || tableCount <= 0 || seatsPerTable <= 0) return []
  const met = new Set<string>()
  const plans: RoundPlan[] = []

  for (let r = 0; r < rounds; r++) {
    const rand = mulberry32(2027 + r * 131)
    const order = shuffle(people, rand)
    const tables: Array<{
      industry: Record<string, number>
      company: Record<string, number>
      members: Participant[]
    }> = Array.from({ length: tableCount }, () => ({ industry: {}, company: {}, members: [] }))

    for (const p of order) {
      let best = -1
      let bestCost = Number.POSITIVE_INFINITY
      for (let t = 0; t < tableCount; t++) {
        const tb = tables[t]
        if (tb.members.length >= seatsPerTable) continue
        let cost = tb.members.length * 0.6
        cost += (tb.industry[p.industry] ?? 0) * 3
        cost += (tb.company[p.company] ?? 0) * 8
        for (const m of tb.members) {
          if (met.has(pairKey(p.id, m.id))) cost += 6
        }
        cost += rand() * 1.5
        if (cost < bestCost) {
          bestCost = cost
          best = t
        }
      }
      if (best === -1) continue
      const tb = tables[best]
      tb.members.push(p)
      tb.industry[p.industry] = (tb.industry[p.industry] ?? 0) + 1
      tb.company[p.company] = (tb.company[p.company] ?? 0) + 1
      for (const m of tb.members) {
        if (m.id !== p.id) met.add(pairKey(p.id, m.id))
      }
    }

    plans.push({
      round: r + 1,
      tables: tables.map((tb, i) => ({ table: i + 1, members: tb.members })),
    })
  }
  return plans
}
