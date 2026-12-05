import { describe, expect, it } from 'vitest'
import { createSeedSnapshot } from './seed'
import { participantsToCSV, suggestionsToCSV } from './csv'

const snapshot = createSeedSnapshot(new Date('2027-01-01T00:00:00Z'))

describe('participantsToCSV', () => {
  it('包含贡献相关列', () => {
    const csv = participantsToCSV(snapshot.participants)
    expect(csv).toContain('贡献类型')
    expect(csv).toContain('贡献形式')
    expect(csv).toContain('行业资源引荐')
  })

  it('带 BOM 与 CRLF，Excel 可直接打开', () => {
    const csv = participantsToCSV(snapshot.participants)
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv).toContain('\r\n')
  })

  it('引号会被正确转义', () => {
    const [first] = snapshot.participants
    const csv = participantsToCSV([{ ...first, name: '陈"思远' }])
    expect(csv).toContain('"陈""思远"')
  })
})

describe('suggestionsToCSV', () => {
  it('导出建议与回复', () => {
    const csv = suggestionsToCSV(snapshot.suggestions)
    expect(csv).toContain('赞同数')
    expect(csv).toContain('组织者回复')
  })

  it('匿名建议不泄露姓名', () => {
    const [first] = snapshot.suggestions
    const csv = suggestionsToCSV([{ ...first, anonymous: true, author: '不该出现' }])
    expect(csv).toContain('匿名')
    expect(csv).not.toContain('不该出现')
  })
})
