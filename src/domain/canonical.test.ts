import { describe, expect, it } from 'vitest'
import { canonicalTag, canonicalTags } from './canonical'

describe('canonicalTag', () => {
  it('中文常量原样返回', () => {
    expect(canonicalTag('技术合作')).toBe('技术合作')
    expect(canonicalTag(' 技术合作 ')).toBe('技术合作')
  })

  it('英文收敛到同一个中文值（大小写无关）', () => {
    expect(canonicalTag('Tech collaboration')).toBe('技术合作')
    expect(canonicalTag('tech collaboration')).toBe('技术合作')
    expect(canonicalTag('TECH COLLABORATION')).toBe('技术合作')
  })

  it('行业、需求类型、活动形式也能收敛', () => {
    expect(canonicalTag('Semiconductors')).toBe('半导体/集成电路')
    expect(canonicalTag('Partnership')).toBe('找合作')
    expect(canonicalTag('Annual gathering')).toBe('年度聚会')
    expect(canonicalTag('Corporation')).toBe('大型企业')
  })

  it('自由文本保持不变', () => {
    expect(canonicalTag('量子计算')).toBe('量子计算')
    expect(canonicalTag('quantum computing')).toBe('quantum computing')
  })

  it('空串安全', () => {
    expect(canonicalTag('   ')).toBe('')
    expect(canonicalTags(['', '  ', '技术合作'])).toEqual(['技术合作'])
  })

  it('中英混着输入会去重成一条', () => {
    expect(canonicalTags(['技术合作', 'Tech collaboration', '联合研发', 'Joint R&D'])).toEqual([
      '技术合作',
      '联合研发',
    ])
  })
})
