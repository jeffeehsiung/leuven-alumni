import { describe, expect, it } from 'vitest'
import { migrateSnapshot } from './migrate'
import { createEmptySnapshot } from './seed'
import { DEFAULT_EVENT } from '../domain/config'

const fallback = () => createEmptySnapshot({ ...DEFAULT_EVENT })

describe('migrateSnapshot', () => {

  it('老快照缺 wechat 时补空串，不会崩', () => {
    const snapshot = migrateSnapshot(
      {
        version: 1,
        participants: [
          { id: 'p1', name: '张伟', cohort: '2012', industry: '半导体/集成电路' },
        ],
        needs: [],
        suggestions: [],
        settings: { ...DEFAULT_EVENT },
      },
      fallback,
    )
    expect(snapshot.participants[0].wechat).toBe('')
    expect(snapshot.people).toEqual([])
  })

  it('名录条目缺字段时补默认值', () => {
    const snapshot = migrateSnapshot(
      {
        version: 1,
        participants: [],
        needs: [],
        suggestions: [],
        people: [{ id: 'x1', name: '李雷' }],
        settings: { ...DEFAULT_EVENT },
      },
      fallback,
    )
    expect(snapshot.people[0].wechat).toBe('')
    expect(snapshot.people[0].alias).toBe('')
    expect(snapshot.people[0].keywords).toEqual([])
    expect(snapshot.people[0].source).toBe('import')
  })

  it('活动缺海报字段时补空串', () => {
    const snapshot = migrateSnapshot(
      {
        version: 1,
        participants: [],
        needs: [],
        suggestions: [],
        events: [{ id: 'e1', title: '聚会', date: '2027-06-12', venue: '上海', status: 'upcoming' }],
        settings: { ...DEFAULT_EVENT },
      },
      fallback,
    )
    expect(snapshot.events[0].theme).toBe('')
    expect(snapshot.events[0].dressCode).toBe('')
    expect(snapshot.events[0].posterStyle).toBe('')
  })
})
