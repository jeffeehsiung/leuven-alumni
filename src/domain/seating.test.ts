import { describe, expect, it } from 'vitest'
import { createSeedSnapshot } from '../data/seed'
import { buildSeating, industryDiversityScore } from './seating'

const people = createSeedSnapshot(new Date('2027-01-01T00:00:00Z')).participants

describe('buildSeating', () => {
  it('容量足够时，每轮把每个人正好分配一次', () => {
    const plans = buildSeating(people, 4, 4, 3)
    expect(plans).toHaveLength(3)
    for (const plan of plans) {
      const ids = plan.tables.flatMap((table) => table.members.map((m) => m.id))
      expect(ids).toHaveLength(people.length)
      expect(new Set(ids).size).toBe(people.length)
      for (const table of plan.tables) {
        expect(table.members.length).toBeLessThanOrEqual(4)
      }
    }
  })

  it('确定性：同样输入得到完全相同的方案（可复现）', () => {
    expect(buildSeating(people, 4, 4, 2)).toEqual(buildSeating(people, 4, 4, 2))
  })

  it('容量不足时不崩溃，只是有人没座位', () => {
    const plans = buildSeating(people, 2, 3, 1)
    const seated = plans[0].tables.reduce((acc, table) => acc + table.members.length, 0)
    expect(seated).toBe(6)
    expect(seated).toBeLessThan(people.length)
  })

  it('空输入返回空方案', () => {
    expect(buildSeating([], 4, 4, 3)).toEqual([])
  })

  it('同一桌尽量不出现同公司的人', () => {
    const plans = buildSeating(people, 4, 4, 1)
    for (const table of plans[0].tables) {
      const companies = table.members.map((m) => m.company).filter(Boolean)
      expect(new Set(companies).size).toBe(companies.length)
    }
  })
})

describe('industryDiversityScore', () => {
  it('落在 0–100 区间', () => {
    const score = industryDiversityScore(buildSeating(people, 4, 4, 1))
    expect(score).toBeGreaterThan(0)
    expect(score).toBeLessThanOrEqual(100)
  })

  it('空方案返回 0', () => {
    expect(industryDiversityScore([])).toBe(0)
  })
})
