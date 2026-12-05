import { describe, expect, it } from 'vitest'
import { autoStyleFor, POSTER_STYLES } from './poster'

const ids = POSTER_STYLES.map((style) => style.id)

describe('autoStyleFor', () => {
  it('同一个活动每次都给同一个风格', () => {
    expect(autoStyleFor('ev-2027')).toBe(autoStyleFor('ev-2027'))
  })

  it('结果一定是已知的风格', () => {
    for (const seed of ['a', 'ev-1', '2027-shanghai', '中文活动', '']) {
      expect(ids).toContain(autoStyleFor(seed))
    }
  })

  it('不同活动会分到不同风格（8 个里至少 4 种）', () => {
    const samples = ['ev-1', 'ev-2', 'ev-3', 'ev-4', 'ev-5', 'ev-6', 'ev-7', 'ev-8']
    const used = new Set(samples.map(autoStyleFor))
    expect(used.size).toBeGreaterThanOrEqual(4)
  })
})
