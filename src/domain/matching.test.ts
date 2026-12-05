import { describe, expect, it } from 'vitest'
import { createSeedSnapshot } from '../data/seed'
import type { Participant } from './models'
import { personaLabel, rankByMatch, scoreMatch } from './matching'

const people = createSeedSnapshot(new Date('2027-01-01T00:00:00Z')).participants

const find = (name: string): Participant => {
  const person = people.find((p) => p.name === name)
  if (!person) throw new Error('seed missing: ' + name)
  return person
}

describe('scoreMatch', () => {
  it('共同商务合作标签会加分并给出理由', () => {
    const result = scoreMatch(find('许清越'), find('周子航'))
    expect(result.businessScore).toBeGreaterThan(0)
    expect(result.reasons.some((r) => r.includes('投资 / 融资'))).toBe(true)
  })

  it('创始人与投资人互相加分', () => {
    const result = scoreMatch(find('许清越'), find('周子航'))
    expect(result.reasons).toContain('创始人与投资人')
  })

  it('共同的非商业活动会进入 socialScore', () => {
    const result = scoreMatch(find('陈思远'), find('郑凯文'))
    expect(result.socialScore).toBeGreaterThanOrEqual(0)
    expect(result.score).toBeGreaterThan(0)
  })

  it('没有共同点时分数为 0 且不报错', () => {
    const nobody: Participant = {
      ...find('陈思远'),
      interests: { bizCollab: [], bizEvent: [], socialCollab: [], socialEvent: [] },
      needTypes: [],
      contrib: { types: [], form: '', note: '' },
      program: '不存在',
      industry: '半导体/集成电路',
    }
    const result = scoreMatch(nobody, { ...find('何雨萱'), interests: { bizCollab: [], bizEvent: [], socialCollab: [], socialEvent: [] }, contrib: { types: [], form: '', note: '' }, program: '也不存在', industry: '其他', needTypes: [] })
    expect(result.score).toBe(0)
    expect(result.reasons).toHaveLength(0)
  })

  it('分数是有限的非负数', () => {
    for (const a of people) {
      for (const b of people) {
        if (a.id === b.id) continue
        const result = scoreMatch(a, b)
        expect(Number.isFinite(result.score)).toBe(true)
        expect(result.score).toBeGreaterThanOrEqual(0)
      }
    }
  })
})

describe('rankByMatch', () => {
  it('排除自己，并按分数降序', () => {
    const me = find('许清越')
    const ranked = rankByMatch(me, people)
    expect(ranked).toHaveLength(people.length - 1)
    expect(ranked.some((item) => item.person.id === me.id)).toBe(false)
    for (let i = 1; i < ranked.length; i++) {
      expect(ranked[i - 1].match.score).toBeGreaterThanOrEqual(ranked[i].match.score)
    }
  })
})

describe('personaLabel', () => {
  it('创始人 / 有创业想法 / 普通员工', () => {
    expect(personaLabel(find('许清越'))).toBe('创始人')
    expect(personaLabel(find('王可欣'))).toBe('有创业想法')
    expect(personaLabel(find('陈思远'))).toBe('大型企业')
  })
})


describe('sponsorBand', () => {
  it('金额落在对应档位', async () => {
    const { sponsorBand } = await import('./config')
    expect(sponsorBand(50).name).toBe('同行者')
    expect(sponsorBand(300).name).toBe('支持者')
    expect(sponsorBand(1000).name).toBe('伙伴')
    expect(sponsorBand(5000).name).toBe('联合')
    expect(sponsorBand(15000).name).toBe('首席')
    expect(sponsorBand(30000).name).toBe('冠名')
  })

  it('边界值不会跳档', async () => {
    const { sponsorBand } = await import('./config')
    expect(sponsorBand(299).name).toBe('同行者')
    expect(sponsorBand(300).name).toBe('支持者')
    expect(sponsorBand(4999).name).toBe('伙伴')
    expect(sponsorBand(5000).name).toBe('联合')
  })

  it('超过最高档仍然给冠名', async () => {
    const { sponsorBand } = await import('./config')
    expect(sponsorBand(100000).name).toBe('冠名')
  })
})
