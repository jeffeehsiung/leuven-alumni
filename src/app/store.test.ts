import { describe, expect, it } from 'vitest'
import { createEmptySnapshot } from '../data/seed'
import { MemoryRepository } from '../data/memoryRepository'
import type { RegisterInput } from '../domain/models'
import { DEFAULT_EVENT } from '../domain/config'
import { AppStore } from './store'

const CLOCK = () => new Date('2027-05-01T10:00:00Z')

function makeStore() {
  const repository = new MemoryRepository(createEmptySnapshot({ ...DEFAULT_EVENT }))
  return { repository, store: new AppStore(repository, CLOCK) }
}

const input: RegisterInput = {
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
  kids: 0,
  dietary: '',
  contrib: { types: ['技术咨询'], form: '无偿帮忙', note: '可以对接验证线' },
  consent: { publishIndustry: true, publishCompany: true, publishContact: false },
}

describe('AppStore.register', () => {
  it('合法输入写入快照并生成编号', () => {
    const { store } = makeStore()
    const result = store.register(input)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.code).toBe('L-001')
    expect(store.getSnapshot().participants).toHaveLength(1)
  })

  it('编号连续递增', () => {
    const { store } = makeStore()
    store.register(input)
    const second = store.register({ ...input, name: '林雨桐' })
    expect(second.ok).toBe(true)
    if (!second.ok) return
    expect(second.value.code).toBe('L-002')
  })

  it('合法输入会同时生成需求墙条目', () => {
    const { store } = makeStore()
    store.register(input)
    const needs = store.getSnapshot().needs
    expect(needs).toHaveLength(1)
    expect(needs[0].text).toBe(input.needText)
  })

  it('非法输入不写入任何数据', () => {
    const { store } = makeStore()
    const result = store.register({ ...input, name: '' })
    expect(result.ok).toBe(false)
    expect(store.getSnapshot().participants).toHaveLength(0)
  })

  it('写入会落盘到 repository', () => {
    const { repository, store } = makeStore()
    store.register(input)
    expect(repository.load()?.participants).toHaveLength(1)
  })

  it('快照不可变：旧引用不会被修改', () => {
    const { store } = makeStore()
    const before = store.getSnapshot()
    store.register(input)
    expect(before.participants).toHaveLength(0)
    expect(store.getSnapshot()).not.toBe(before)
  })
})

describe('AppStore 其它用例', () => {
  it('签到与撤销', () => {
    const { store } = makeStore()
    const result = store.register(input)
    if (!result.ok) throw new Error('setup failed')
    store.toggleCheckIn(result.value.id)
    expect(store.getSnapshot().participants[0].checkedInAt).toBe('2027-05-01T10:00:00.000Z')
    store.toggleCheckIn(result.value.id)
    expect(store.getSnapshot().participants[0].checkedInAt).toBeNull()
  })

  it('建议点赞累加', () => {
    const { store } = makeStore()
    store.addSuggestion({ cat: '现场形式', text: '砍掉长演讲', author: '', anonymous: true })
    const id = store.getSnapshot().suggestions[0].id
    store.voteSuggestion(id)
    store.voteSuggestion(id)
    expect(store.getSnapshot().suggestions[0].votes).toBe(2)
  })

  it('回复会记录时间', () => {
    const { store } = makeStore()
    store.addSuggestion({ cat: '餐饮', text: '等餐太久', author: '', anonymous: true })
    const id = store.getSnapshot().suggestions[0].id
    store.replySuggestion(id, '下一届餐前置')
    const suggestion = store.getSnapshot().suggestions[0]
    expect(suggestion.reply).toBe('下一届餐前置')
    expect(suggestion.repliedAt).toBe('2027-05-01T10:00:00.000Z')
  })

  it('清空后保留活动设置', () => {
    const { store } = makeStore()
    store.register(input)
    store.clearAll()
    expect(store.getSnapshot().participants).toHaveLength(0)
    expect(store.getSnapshot().settings.eventName).toBe(DEFAULT_EVENT.eventName)
  })
})
