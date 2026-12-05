import { describe, expect, it } from 'vitest'
import { createSeedSnapshot } from '../data/seed'
import { needTypeStats, needPeers, interestHeat, capacityInfo } from './selectors'

const snapshot = createSeedSnapshot(new Date('2027-01-01T00:00:00Z'))
const participants = snapshot.participants

describe('needTypeStats', () => {
  it('按人数降序，且只统计已确认', () => {
    const rows = needTypeStats(participants, snapshot.needs)
    expect(rows.length).toBeGreaterThan(0)
    for (let i = 1; i < rows.length; i += 1) {
      expect(rows[i - 1].people).toBeGreaterThanOrEqual(rows[i].people)
    }
  })

  it('待确认的人不计入人数', () => {
    const withPending = [
      ...participants,
      { ...participants[0], id: 'pending-1' as typeof participants[0]['id'], status: 'pending' as const, needTypes: ['找投资' as const] },
    ]
    const before = needTypeStats(participants, []).find((r) => r.type === '找投资')?.people ?? 0
    const after = needTypeStats(withPending, []).find((r) => r.type === '找投资')?.people ?? 0
    expect(after).toBe(before)
  })

  it('没有需求的类型不会出现', () => {
    const rows = needTypeStats([], [])
    expect(rows).toHaveLength(0)
  })
})

describe('needPeers', () => {
  it('每个分组至少一个人，且分组不重复', () => {
    const groups = needPeers(participants)
    const types = groups.map((g) => g.type)
    expect(new Set(types).size).toBe(types.length)
    for (const group of groups) expect(group.people.length).toBeGreaterThan(0)
  })
})

describe('interestHeat', () => {
  it('每个维度内部按热度降序', () => {
    const rows = interestHeat(participants)
    const byDim = new Map<string, number[]>()
    for (const row of rows) {
      const list = byDim.get(row.dimensionKey) ?? []
      list.push(row.count)
      byDim.set(row.dimensionKey, list)
    }
    for (const counts of byDim.values()) {
      for (let i = 1; i < counts.length; i += 1) {
        expect(counts[i - 1]).toBeGreaterThanOrEqual(counts[i])
      }
    }
  })
})

describe('capacityInfo', () => {
  it('满员时 remaining 为 0 且 full 为 true', () => {
    const tiny = { ...snapshot, settings: { ...snapshot.settings, capacity: 1 } }
    const info = capacityInfo(tiny)
    expect(info.full).toBe(true)
    expect(info.remaining).toBe(0)
  })

  it('容量为 0 时不出现负数剩余', () => {
    const zero = { ...snapshot, settings: { ...snapshot.settings, capacity: 0 } }
    expect(capacityInfo(zero).remaining).toBe(0)
  })
})
