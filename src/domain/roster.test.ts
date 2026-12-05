import { describe, expect, it } from 'vitest'
import { parseRoster } from './roster'

describe('parseRoster', () => {
  it('空格分隔：姓名 届别 行业 公司', () => {
    const [entry] = parseRoster('张伟 2012 半导体 华虹')
    expect(entry.name).toBe('张伟')
    expect(entry.cohort).toBe('2012')
    expect(entry.industry).toBe('半导体/集成电路')
    expect(entry.company).toBe('华虹')
  })

  it('横线分隔', () => {
    const [entry] = parseRoster('李雷-2015-生物医药-某某资本')
    expect(entry.name).toBe('李雷')
    expect(entry.cohort).toBe('2015')
    expect(entry.industry).toBe('生物医药/医疗')
  })

  it('12级 这种短年份', () => {
    const [entry] = parseRoster('12级 韩梅梅 微电子')
    expect(entry.cohort).toBe('2012')
    expect(entry.industry).toBe('半导体/集成电路')
  })

  it('括号与中文逗号', () => {
    const [entry] = parseRoster('王芳（2018级，人工智能）')
    expect(entry.name).toBe('王芳')
    expect(entry.cohort).toBe('2018')
    expect(entry.industry).toBe('人工智能/数据')
  })

  it('多行 + 同名同届去重', () => {
    const list = parseRoster('张伟 2012 半导体\n张伟 2012 半导体\n李雷 2015 金融')
    expect(list).toHaveLength(2)
  })

  it('解析不出姓名的行直接丢弃', () => {
    const list = parseRoster('2012 半导体\n\n')
    expect(list).toHaveLength(0)
  })

  it('没有届别也能导入', () => {
    const [entry] = parseRoster('赵敏 咨询 麦肯锡')
    expect(entry.name).toBe('赵敏')
    expect(entry.cohort).toBe('')
    expect(entry.industry).toBe('咨询/法律')
  })
})

describe('parseRoster · 微信号', () => {
  it('wx: 标注', () => {
    const [entry] = parseRoster('张伟 2012 半导体 华虹 wx:zhangwei88')
    expect(entry.wechat).toBe('zhangwei88')
    expect(entry.company).toBe('华虹')
  })

  it('微信：中文冒号', () => {
    const [entry] = parseRoster('李雷 2015 生物医药 微信：lilei_2015')
    expect(entry.wechat).toBe('lilei_2015')
  })

  it('裸的 ID 词也能认出', () => {
    const [entry] = parseRoster('韩梅梅 2012 微电子 hanmeimei96')
    expect(entry.wechat).toBe('hanmeimei96')
  })

  it('没有微信号时为空', () => {
    const [entry] = parseRoster('王芳 2018 人工智能')
    expect(entry.wechat).toBe('')
  })
})

describe('parseRoster · 英文名 / 拼音名', () => {
  it('英文名 + 裸微信号（用户报的 case）', () => {
    const list = parseRoster('jeffee 2020 多模態模型  jeffeehsiung')
    expect(list).toHaveLength(1)
    const [entry] = list
    expect(entry.name).toBe('jeffee')
    expect(entry.cohort).toBe('2020')
    expect(entry.wechat).toBe('jeffeehsiung')
    expect(entry.industry).toBe('人工智能/数据')
  })

  it('英文全名带空格', () => {
    const [entry] = parseRoster('Jeffee Li 2019 AI jeffeehsiung')
    expect(entry.name).toBe('Jeffee')
    expect(entry.wechat).toBe('jeffeehsiung')
  })

  it('拼音名 + 横线分隔', () => {
    const [entry] = parseRoster('Zhang Wei-2018-半导体-华虹')
    expect(entry.name).toMatch(/Zhang/i)
    expect(entry.cohort).toBe('2018')
  })

  it('多个英文词时，长的是微信号', () => {
    const [entry] = parseRoster('Amy 2016 消费 retail amy_wx_2024')
    expect(entry.name).toBe('Amy')
    expect(entry.wechat).toBe('amy_wx_2024')
  })

  it('AI/CS 这种缩写不会被当成名字', () => {
    const [entry] = parseRoster('王芳 2018 AI cs_zhang')
    expect(entry.name).toBe('王芳')
  })
})
