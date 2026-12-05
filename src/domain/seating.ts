/**
 * 换桌分组算法。
 *
 * 这是一个「约束松弛 + 贪心」的启发式：
 * 每轮按随机顺序逐人落桌，选择当前代价最小的桌。
 * 代价 = 人数权重 + 同行业人数 + 同公司人数 + 与已见过的人重逢次数 + 抖动。
 *
 * 时间复杂度：O(R · N · T · s)
 *   R = 轮数, N = 人数, T = 桌数, s = 每桌人数（内层只为计算"重逢"遍历同桌）
 * 空间复杂度：O(N + T + P)
 *   P = 已见过的人对数（最多 N·(N-1)/2，实际远小于此）
 *
 * 为什么不用精确算法：这是 NP-hard 的图划分问题，
 * 200 人规模下精确解的代价远超收益，贪心 + 抖动在实测中已经足够。
 */
import { SEATING_SEED, SEATING_WEIGHTS, type SeatingWeights } from './config'
import type { Participant } from './models'

export interface SeatingConfig {
  readonly tables: number
  readonly seatsPerTable: number
  readonly rounds: number
}

export interface TableAssignment {
  readonly table: number
  readonly members: readonly Participant[]
}

export interface RoundPlan {
  readonly round: number
  readonly tables: readonly TableAssignment[]
}

export interface SeatingInput {
  readonly people: readonly Participant[]
  readonly config: SeatingConfig
}

/** 策略接口：将来换算法（如整数规划）只要实现它 */
export interface SeatingStrategy<I, O> {
  run(input: I): O
}

/** mulberry32：确定性 PRNG，同种子同结果，方便测试与复现 */
function mulberry32(seed: number): () => number {
  let a = seed
  return function next(): number {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffle<T>(items: readonly T[], rand: () => number): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const tmp = out[i]
    out[i] = out[j]
    out[j] = tmp
  }
  return out
}

const pairKey = (a: string, b: string): string => (a < b ? a + '|' + b : b + '|' + a)

interface TableState {
  readonly industry: Map<string, number>
  readonly company: Map<string, number>
  readonly members: Participant[]
}

export class DiversitySeatingStrategy implements SeatingStrategy<SeatingInput, readonly RoundPlan[]> {
  constructor(
    private readonly weights: SeatingWeights = SEATING_WEIGHTS,
    private readonly seedBase: number = SEATING_SEED,
  ) {}

  run(input: SeatingInput): readonly RoundPlan[] {
    const { people, config } = input
    const tableCount = Math.trunc(config.tables)
    const seats = Math.trunc(config.seatsPerTable)
    const rounds = Math.trunc(config.rounds)
    if (people.length === 0 || tableCount <= 0 || seats <= 0 || rounds <= 0) return []

    const met = new Set<string>()
    const plans: RoundPlan[] = []

    for (let round = 0; round < rounds; round++) {
      const rand = mulberry32(this.seedBase + round * 131)
      const order = shuffle(people, rand)
      const tables: TableState[] = Array.from({ length: tableCount }, () => ({
        industry: new Map<string, number>(),
        company: new Map<string, number>(),
        members: [],
      }))

      for (const person of order) {
        let bestTable = -1
        let bestCost = Number.POSITIVE_INFINITY

        for (let t = 0; t < tableCount; t++) {
          const table = tables[t]
          if (table.members.length >= seats) continue

          let cost = table.members.length * this.weights.occupancy
          cost += (table.industry.get(person.industry) ?? 0) * this.weights.sameIndustry
          cost += (table.company.get(person.company) ?? 0) * this.weights.sameCompany
          for (const mate of table.members) {
            if (met.has(pairKey(person.id, mate.id))) cost += this.weights.repeatPair
          }
          cost += rand() * this.weights.jitter

          if (cost < bestCost) {
            bestCost = cost
            bestTable = t
          }
        }

        if (bestTable === -1) continue // 容量不足，跳过（上游会提示超员）

        const table = tables[bestTable]
        table.members.push(person)
        table.industry.set(person.industry, (table.industry.get(person.industry) ?? 0) + 1)
        table.company.set(person.company, (table.company.get(person.company) ?? 0) + 1)
        for (const mate of table.members) {
          if (mate.id !== person.id) met.add(pairKey(person.id, mate.id))
        }
      }

      plans.push({
        round: round + 1,
        tables: tables.map((table, index) => ({ table: index + 1, members: table.members })),
      })
    }

    return plans
  }
}

/** 兼容旧调用签名的门面函数 */
export function buildSeating(
  people: readonly Participant[],
  tables: number,
  seatsPerTable: number,
  rounds: number,
): RoundPlan[] {
  const strategy = new DiversitySeatingStrategy()
  return [
    ...strategy.run({ people, config: { tables, seatsPerTable, rounds } }),
  ] as RoundPlan[]
}

/**
 * 行业多样性指数：每桌不同行业数之和 / 总人数，0–100。
 * 时间 O(N)，空间 O(T)。
 */
export function industryDiversityScore(plans: readonly RoundPlan[]): number {
  const first = plans[0]
  if (!first) return 0
  let distinct = 0
  let total = 0
  for (const table of first.tables) {
    const industries = new Set<string>()
    for (const member of table.members) industries.add(member.industry)
    distinct += industries.size
    total += table.members.length
  }
  return total === 0 ? 0 : Math.round((distinct / total) * 100)
}
