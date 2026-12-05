import { describe, expect, it } from 'vitest'
import type { RegisterInput } from './models'
import { validateRegistration } from './validation'

const base: RegisterInput = {
  name: '张靖',
  cohort: '2008',
  program: '材料科学与工程',
  title: '研发经理',
  companyStage: '大型企业',
  isFounder: false,
  hasStartupIdea: false,
  startupIdeaNote: '',
  interests: { bizCollab: ['技术合作'], bizEvent: ['技术沙龙'], socialCollab: [], socialEvent: [] },
  company: '中芯国际',
  city: '上海',
  industry: '半导体/集成电路',
  keywords: '光刻胶, 薄膜工艺',
  needTypes: ['找技术伙伴'],
  needText: '在找做先进封装的高校课题组',
  contact: 'zhangjing_demo',
  email: 'zhangjing@example.com',
  wechat: 'test_wx_01',
  kids: 1,
  dietary: '素食',
  contrib: { types: ['技术咨询'], form: '无偿帮忙', note: '' },
  consent: { publishIndustry: true, publishCompany: true, publishContact: false },
}

describe('validateRegistration', () => {
  it('合法输入通过，并切分关键词', () => {
    const result = validateRegistration(base)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.keywords).toEqual(['光刻胶', '薄膜工艺'])
    expect(result.value.industry).toBe('半导体/集成电路')
  })

  it('缺姓名时报错', () => {
    const result = validateRegistration({ ...base, name: '   ' })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.map((i) => i.field)).toContain('name')
  })

  it('届别可以写 08 / 2015 级，会被规范成 4 位年份', () => {
    for (const [input, expected] of [['08', '2008'], ['2015级', '2015'], ['2012 级', '2012']] as const) {
      const result = validateRegistration({ ...base, cohort: input })
      expect(result.ok, input).toBe(true)
      if (!result.ok) return
      expect(result.value.cohort).toBe(expected)
    }
  })

  it('届别超出合理范围时拦截', () => {
    for (const bad of ['1849', '2200', 'abc']) {
      const result = validateRegistration({ ...base, cohort: bad })
      expect(result.ok, bad).toBe(false)
    }
  })

  it('行业必须在枚举内', () => {
    const result = validateRegistration({ ...base, industry: '区块链' })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.map((i) => i.field)).toContain('industry')
  })

  it('儿童数量有上限', () => {
    const result = validateRegistration({ ...base, kids: 99 })
    expect(result.ok).toBe(false)
  })

  it('邮箱必填', () => {
    const result = validateRegistration({ ...base, email: '' })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.map((i) => i.field)).toContain('email')
  })

  it('邮箱格式不对会报错', () => {
    const result = validateRegistration({ ...base, email: 'not-an-email' })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.map((i) => i.field)).toContain('email')
  })

  it('需求描述有长度上限', () => {
    const result = validateRegistration({ ...base, needText: 'x'.repeat(500) })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.map((i) => i.field)).toContain('needText')
  })

  it('错误可以一次返回多条', () => {
    const result = validateRegistration({ ...base, name: '', cohort: 'x', industry: 'y' })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.length).toBeGreaterThanOrEqual(3)
  })
})

describe('微信号必填', () => {
  it('缺微信号会被拦下', () => {
    const result = validateRegistration({ ...base, wechat: '' })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.some((issue) => issue.field === 'wechat')).toBe(true)
    }
  })

  it('带空格的微信号不合法', () => {
    const result = validateRegistration({ ...base, wechat: 'zhang wei' })
    expect(result.ok).toBe(false)
  })

  it('手机号当微信号可以', () => {
    const result = validateRegistration({ ...base, wechat: '13800138000' })
    expect(result.ok).toBe(true)
  })

  it('太短的不行', () => {
    const result = validateRegistration({ ...base, wechat: 'ab' })
    expect(result.ok).toBe(false)
  })
})
