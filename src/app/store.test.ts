import { describe, expect, it } from 'vitest'
import type { AppSnapshot, Participant } from '../domain/models'
import type { Repository } from '../data/repository'
import { DEFAULT_EVENT } from '../domain/config'
import type { RegisterInput } from '../domain/models'
import { MemoryRepository } from '../data/memoryRepository'
import { createEmptySnapshot } from '../data/seed'
import { AppStore } from './store'
import { ledgerSummary } from './selectors'

const CLOCK = () => new Date('2027-05-01T10:00:00Z')

async function makeStore() {
  const repository = new MemoryRepository(createEmptySnapshot({ ...DEFAULT_EVENT }))
  const store = new AppStore(repository, CLOCK)
  await store.init()
  return { repository, store }
}

const input: RegisterInput = {
  name: '张靖',
  cohort: '2008',
  program: '材料科学与工程',
  title: '研发经理',
  company: '中芯国际',
  companyStage: '大型企业',
  isFounder: false,
  hasStartupIdea: false,
  startupIdeaNote: '',
  interests: { bizCollab: ['技术合作'], bizEvent: ['技术沙龙'], socialCollab: [], socialEvent: [] },
  city: '上海',
  industry: '半导体/集成电路',
  keywords: '光刻胶, 薄膜工艺',
  needTypes: ['找技术伙伴'],
  needText: '在找做先进封装的高校课题组',
  contact: 'zhangjing_demo',
  email: 'zhangjing@example.com',
  wechat: 'test_wx_01',
  kids: 0,
  dietary: '',
  contrib: { types: ['技术咨询'], form: '无偿帮忙', note: '可以对接验证线' },
  consent: { publishIndustry: true, publishCompany: true, publishContact: false },
}

describe('AppStore.init', () => {
  it('从仓储加载快照', async () => {
    const { store } = await makeStore()
    expect(store.getReady()).toBe(true)
    expect(store.getSnapshot().participants).toHaveLength(0)
  })

  it('仓储为 null 时落回种子数据', async () => {
    const store = new AppStore(new MemoryRepository(null), CLOCK)
    await store.init()
    expect(store.getSnapshot().participants.length).toBeGreaterThan(0)
  })

  it('init 幂等', async () => {
    const { store } = await makeStore()
    await store.init()
    await store.init()
    expect(store.getSnapshot().participants).toHaveLength(0)
  })
})

describe('AppStore.register', () => {
  it('合法输入写入快照并生成编号', async () => {
    const { store } = await makeStore()
    const result = await store.register(input)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.code).toBe('L-001')
    expect(store.getSnapshot().participants).toHaveLength(1)
  })

  it('编号连续递增', async () => {
    const { store } = await makeStore()
    await store.register(input)
    const second = await store.register({ ...input, name: '林雨桐' })
    if (!second.ok) throw new Error('expected ok')
    expect(second.value.code).toBe('L-002')
  })

  it('合法输入会同时生成需求墙条目', async () => {
    const { store } = await makeStore()
    await store.register(input)
    const needs = store.getSnapshot().needs
    expect(needs).toHaveLength(1)
    expect(needs[0].text).toBe(input.needText)
  })

  it('非法输入不写入任何数据', async () => {
    const { store } = await makeStore()
    const result = await store.register({ ...input, name: '' })
    expect(result.ok).toBe(false)
    expect(store.getSnapshot().participants).toHaveLength(0)
  })

  it('写入会落盘到 repository', async () => {
    const { repository, store } = await makeStore()
    await store.register(input)
    await new Promise((resolve) => setTimeout(resolve, 0))
    const saved = await repository.load()
    expect(saved?.participants).toHaveLength(1)
  })

  it('快照不可变：旧引用不会被修改', async () => {
    const { store } = await makeStore()
    const before = store.getSnapshot()
    await store.register(input)
    expect(before.participants).toHaveLength(0)
    expect(store.getSnapshot()).not.toBe(before)
  })
})

describe('容量与候补', () => {
  it('满员后报名进入候补', async () => {
    const { store } = await makeStore()
    store.updateSettings({ capacity: 1 })
    const first = await store.register(input)
    const second = await store.register({ ...input, name: '第二人' })
    expect(first.ok && first.value.status).toBe('pending')
    expect(second.ok && second.value.status).toBe('waitlisted')
  })

  it('候补不算占用正常名额', async () => {
    const { store } = await makeStore()
    store.updateSettings({ capacity: 1 })
    await store.register(input)
    await store.register({ ...input, name: '候补者' })
    const snapshot = store.getSnapshot()
    const taken = snapshot.participants.filter((p) => p.status !== 'waitlisted' && p.status !== 'rejected').length
    expect(taken).toBe(1)
  })
})

describe('赞助跟进', () => {
  it('新意向默认是「待联系」', async () => {
    const { store } = await makeStore()
    store.addSponsor({ company: '测试资本', contact: 'wx', message: '', amount: 500, tier: '支持者', logoUrl: '' })
    expect(store.getSnapshot().sponsors[0].status).toBe('new')
  })

  it('状态可以流转到已打款，并记录备注与时间', async () => {
    const { store } = await makeStore()
    store.addSponsor({ company: '测试资本', contact: '', message: '', amount: 1000, tier: '伙伴', logoUrl: 'https://example.com/logo.png' })
    const id = store.getSnapshot().sponsors[0].id
    store.setSponsorStatus(id, 'contacted')
    expect(store.getSnapshot().sponsors[0].status).toBe('contacted')
    store.setSponsorStatus(id, 'paid', '已到账，走对公')
    const entry = store.getSnapshot().sponsors[0]
    expect(entry.status).toBe('paid')
    expect(entry.followUpNote).toBe('已到账，走对公')
    expect(entry.updatedAt).toBeTruthy()
  })
})

describe('活动发起与账本', () => {
  it('校友发起活动 → 待审核 → 通过后变 upcoming', async () => {
    const { store } = await makeStore()
    const event = store.proposeEvent({
      title: '半导体闭门沙龙', date: '2027-03-21', venue: '张江', capacity: 12,
      kind: '行业沙龙', summary: '聊设备验证', hostName: '郑凯文', hostContact: 'demo',
    })
    expect(event.status).toBe('proposed')
    store.approveEvent(event.id)
    const updated = store.getSnapshot().events.find((e) => e.id === event.id)
    expect(updated?.status).toBe('upcoming')
  })

  it('账本收支与结余', async () => {
    const { store } = await makeStore()
    store.addLedgerEntry({ date: '2027-01-01', category: '赞助', direction: 'income', amount: 1000, note: '', createdBy: 'A' })
    store.addLedgerEntry({ date: '2027-01-02', category: '餐饮', direction: 'expense', amount: 400, note: '', createdBy: 'A' })
    const summary = ledgerSummary(store.getSnapshot().ledger)
    expect(summary.income).toBe(1000)
    expect(summary.expense).toBe(400)
    expect(summary.balance).toBe(600)
  })

  it('金额取绝对值，负数录入不会变成负支出', async () => {
    const { store } = await makeStore()
    store.addLedgerEntry({ date: '2027-01-01', category: '餐饮', direction: 'expense', amount: -300, note: '', createdBy: 'A' })
    expect(store.getSnapshot().ledger[0].amount).toBe(300)
  })
})

describe('AppStore 其它用例', () => {
  it('签到与撤销', async () => {
    const { store } = await makeStore()
    const result = await store.register(input)
    if (!result.ok) throw new Error('setup failed')
    store.toggleCheckIn(result.value.id)
    expect(store.getSnapshot().participants[0].checkedInAt).toBe('2027-05-01T10:00:00.000Z')
    store.toggleCheckIn(result.value.id)
    expect(store.getSnapshot().participants[0].checkedInAt).toBeNull()
  })

  it('建议点赞累加', async () => {
    const { store } = await makeStore()
    store.addSuggestion({ cat: '现场形式', text: '砍掉长演讲', author: '', anonymous: true })
    const id = store.getSnapshot().suggestions[0].id
    store.voteSuggestion(id)
    store.voteSuggestion(id)
    expect(store.getSnapshot().suggestions[0].votes).toBe(2)
  })

  it('回复会记录时间', async () => {
    const { store } = await makeStore()
    store.addSuggestion({ cat: '餐饮', text: '等餐太久', author: '', anonymous: true })
    const id = store.getSnapshot().suggestions[0].id
    store.replySuggestion(id, '下一届餐前置')
    const suggestion = store.getSnapshot().suggestions[0]
    expect(suggestion.reply).toBe('下一届餐前置')
    expect(suggestion.repliedAt).toBe('2027-05-01T10:00:00.000Z')
  })

  it('清空后保留活动设置', async () => {
    const { store } = await makeStore()
    await store.register(input)
    store.clearAll()
    expect(store.getSnapshot().participants).toHaveLength(0)
    expect(store.getSnapshot().settings.eventName).toBe(DEFAULT_EVENT.eventName)
  })
})

describe('updateProfile', () => {
  it('改需求后，需求墙上的帖子跟着重建', async () => {
    const { store } = await makeStore()
    const created = await store.register({ ...input, needTypes: ['找合作'], needText: '想找材料企业' })
    if (!created.ok) throw new Error('register failed')
    const person = created.value
    store.updateProfile(person.id, {
      keywords: ['新材料'],
      needTypes: ['找投资'],
      needText: '想找天使轮',
      title: person.title,
      company: person.company,
      industry: person.industry,
      wechat: 'test_wx_01',
      interests: person.interests,
      contrib: person.contrib,
      consent: person.consent,
    })
    const updated = store.getSnapshot().participants.find((p) => p.id === person.id)!
    expect(updated.needTypes).toEqual(['找投资'])
    expect(updated.keywords).toEqual(['新材料'])
    const posts = store.getSnapshot().needs.filter((n) => n.authorId === person.id)
    expect(posts).toHaveLength(1)
    expect(posts[0].type).toBe('找投资')
    expect(posts[0].text).toBe('想找天使轮')
  })

  it('清空需求描述时，帖子被移除', async () => {
    const { store } = await makeStore()
    const created = await store.register({ ...input, needTypes: ['找合作'], needText: '想找材料企业' })
    if (!created.ok) throw new Error('register failed')
    const person = created.value
    store.updateProfile(person.id, {
      keywords: [],
      needTypes: [],
      needText: '',
      title: person.title,
      company: person.company,
      industry: person.industry,
      wechat: 'test_wx_01',
      interests: person.interests,
      contrib: person.contrib,
      consent: person.consent,
    })
    expect(store.getSnapshot().needs.filter((n) => n.authorId === person.id)).toHaveLength(0)
  })
})

describe('校友名录', () => {
  it('批量导入写进名录，不直接变成报名', async () => {
    const { store } = await makeStore()
    const result = store.importRoster([
      { name: '张伟', cohort: '2012', industry: '半导体/集成电路', company: '华虹' },
      { name: '李雷', cohort: '2015', industry: '生物医药/医疗', company: '某某资本' },
    ])
    expect(result.created).toBe(2)
    expect(store.getSnapshot().people).toHaveLength(2)
    expect(store.getSnapshot().participants).toHaveLength(0)
  })

  it('重复导入同一个人只更新，不重复', async () => {
    const { store } = await makeStore()
    store.importRoster([{ name: '张伟', cohort: '2012', industry: '半导体/集成电路', company: '华虹' }])
    const second = store.importRoster([
      { name: '张伟', cohort: '2012', industry: '半导体/集成电路', company: '中芯国际' },
    ])
    expect(second.updated).toBe(1)
    expect(store.getSnapshot().people).toHaveLength(1)
  })

  it('报名成功后自动进名录', async () => {
    const { store } = await makeStore()
    const created = await store.register({ ...input, needText: '想找材料企业', needTypes: ['找合作'] })
    if (!created.ok) throw new Error('register failed')
    const people = store.getSnapshot().people
    expect(people).toHaveLength(1)
    expect(people[0].name).toBe(input.name)
    expect(people[0].source).toBe('registration')
  })

  it('改资料会同步到名录', async () => {
    const { store } = await makeStore()
    const created = await store.register({ ...input, needText: '想找材料企业', needTypes: ['找合作'] })
    if (!created.ok) throw new Error('register failed')
    store.updateProfile(created.value.id, {
      keywords: ['新关键词'],
      needTypes: ['找投资'],
      needText: '换成找投资',
      title: '新职位',
      company: '新公司',
      industry: '金融/投资',
      wechat: 'test_wx_01',
      interests: created.value.interests,
      contrib: created.value.contrib,
      consent: created.value.consent,
    })
    const record = store.getSnapshot().people[0]
    expect(record.needTypes).toEqual(['找投资'])
    expect(record.company).toBe('新公司')
    expect(record.keywords).toEqual(['新关键词'])
  })
})

describe('名录按微信号去重', () => {
  it('同一个微信号再次导入是更新，不是新增', async () => {
    const { store } = await makeStore()
    store.importRoster([
      { name: '张伟', cohort: '2012', industry: '半导体/集成电路', company: '华虹', wechat: 'zhangwei88' },
    ])
    const second = store.importRoster([
      { name: '张伟(改名)', cohort: '2013', industry: '金融/投资', company: '某基金', wechat: 'zhangwei88' },
    ])
    expect(second.updated).toBe(1)
    expect(second.created).toBe(0)
    expect(store.getSnapshot().people).toHaveLength(1)
  })

  it('同名同届但微信号不同 → 两个人', async () => {
    const { store } = await makeStore()
    store.importRoster([
      { name: '张伟', cohort: '2012', industry: '半导体/集成电路', company: '华虹', wechat: 'zw_a' },
      { name: '张伟', cohort: '2012', industry: '金融/投资', company: '某基金', wechat: 'zw_b' },
    ])
    expect(store.getSnapshot().people).toHaveLength(2)
  })
})

describe('补录微信号', () => {
  it('补上之后不算缺失', async () => {
    const { store } = await makeStore()
    store.importRoster([{ name: '张伟', cohort: '2012', industry: '半导体/集成电路', company: '华虹' }])
    const person = store.getSnapshot().people[0]
    const result = store.setPersonWechat(person.id, 'zhangwei88')
    expect(result.ok).toBe(true)
    expect(store.getSnapshot().people[0].wechat).toBe('zhangwei88')
  })

  it('微信号已被别人占用时拒绝', async () => {
    const { store } = await makeStore()
    store.importRoster([
      { name: '张伟', cohort: '2012', industry: '半导体/集成电路', company: '华虹', wechat: 'dup_wx' },
      { name: '李雷', cohort: '2015', industry: '生物医药/医疗', company: '某资本' },
    ])
    const second = store.getSnapshot().people[1]
    const result = store.setPersonWechat(second.id, 'DUP_WX')
    expect(result.ok).toBe(false)
    expect(result.error).toContain('张伟')
  })
})

describe('保存冲突', () => {
  it('409 时重新加载最新快照并标记 conflict，不静默丢改动', async () => {
    const { store, repository } = await makeStore()
    const fresh = createEmptySnapshot({ ...DEFAULT_EVENT })
    const conflict = Object.assign(new Error('commit conflict'), { status: 409 })
    repository.save = async () => {
      throw conflict
    }
    repository.load = async () => ({
      ...fresh,
      participants: [],
      people: [],
      settings: { ...DEFAULT_EVENT, eventName: '别人刚改的' },
    })
    store.updateSettings({ eventName: '我改的' })
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(store.getSyncState()).toBe('conflict')
    expect(store.getSnapshot().settings.eventName).toBe('别人刚改的')
  })
})

describe('远端模式下报名', () => {
  it('报名后只刷新本地状态，不再写整份快照（避免 409 与无谓写入）', async () => {
    let serverRev = 5
    const saved: number[] = []
    let serverParticipants: Participant[] = []
    const repository = {
      async load() {
        return {
          ...createEmptySnapshot({ ...DEFAULT_EVENT }),
          rev: serverRev,
          people: [],
          participants: serverParticipants,
        }
      },
      async save(next: AppSnapshot) {
        if (next.rev !== serverRev) throw Object.assign(new Error('conflict'), { status: 409 })
        serverRev += 1
        saved.push(next.rev)
      },
      async createParticipant() {
        serverRev += 1
        const person = {
          id: 'p-remote', personId: '', code: 'L-001', name: '远端甲', cohort: '2012',
          program: '', title: '', company: '', companyStage: '大型企业', isFounder: false,
          hasStartupIdea: false, startupIdeaNote: '', city: '上海', industry: '半导体/集成电路',
          keywords: [], interests: { bizCollab: [], bizEvent: [], socialCollab: [], socialEvent: [] },
          needTypes: [], needText: '', contact: '', email: 'a@b.com', wechat: 'wx_remote',
          consent: { publishIndustry: true, publishCompany: true, publishContact: false },
          contrib: { types: [], form: '', note: '' }, kids: 0, dietary: '',
          registeredAt: new Date().toISOString(), checkedInAt: null, status: 'pending',
        } as unknown as Participant
        serverParticipants = [person]
        return person
      },
    } as unknown as Repository

    const store = new AppStore(repository, CLOCK)
    await store.init()
    const result = await store.register({ ...input, name: '远端甲', wechat: 'wx_remote' })
    expect(result.ok).toBe(true)
    await new Promise((resolve) => setTimeout(resolve, 30))

    expect(saved).toHaveLength(0)                 // 没有多余写入
    expect(store.getSyncState()).toBe('idle')     // 也没有冲突提示
    expect(store.getSnapshot().participants).toHaveLength(1) // 状态来自服务端刷新
  })
})

describe('校友名录', () => {
  it('批量导入写进名录，不直接变成报名', async () => {
    const { store } = await makeStore()
    const result = store.importRoster([
      { name: '张伟', cohort: '2012', industry: '半导体/集成电路', company: '华虹' },
      { name: '李雷', cohort: '2015', industry: '生物医药/医疗', company: '某某资本' },
    ])
    expect(result.created).toBe(2)
    expect(store.getSnapshot().people).toHaveLength(2)
    expect(store.getSnapshot().participants).toHaveLength(0)
  })

  it('重复导入同一个人只更新，不重复', async () => {
    const { store } = await makeStore()
    store.importRoster([{ name: '张伟', cohort: '2012', industry: '半导体/集成电路', company: '华虹' }])
    const second = store.importRoster([
      { name: '张伟', cohort: '2012', industry: '半导体/集成电路', company: '中芯国际' },
    ])
    expect(second.updated).toBe(1)
    expect(store.getSnapshot().people).toHaveLength(1)
  })

  it('报名成功后自动进名录', async () => {
    const { store } = await makeStore()
    const created = await store.register({ ...input, needText: '想找材料企业', needTypes: ['找合作'] })
    if (!created.ok) throw new Error('register failed')
    const people = store.getSnapshot().people
    expect(people).toHaveLength(1)
    expect(people[0].name).toBe(input.name)
    expect(people[0].source).toBe('registration')
  })

  it('改资料会同步到名录', async () => {
    const { store } = await makeStore()
    const created = await store.register({ ...input, needText: '想找材料企业', needTypes: ['找合作'] })
    if (!created.ok) throw new Error('register failed')
    store.updateProfile(created.value.id, {
      keywords: ['新关键词'],
      needTypes: ['找投资'],
      needText: '换成找投资',
      title: '新职位',
      company: '新公司',
      industry: '金融/投资',
      wechat: 'test_wx_01',
      interests: created.value.interests,
      contrib: created.value.contrib,
      consent: created.value.consent,
    })
    const record = store.getSnapshot().people[0]
    expect(record.needTypes).toEqual(['找投资'])
    expect(record.company).toBe('新公司')
    expect(record.keywords).toEqual(['新关键词'])
  })
})

describe('名录按微信号去重', () => {
  it('同一个微信号再次导入是更新，不是新增', async () => {
    const { store } = await makeStore()
    store.importRoster([
      { name: '张伟', cohort: '2012', industry: '半导体/集成电路', company: '华虹', wechat: 'zhangwei88' },
    ])
    const second = store.importRoster([
      { name: '张伟(改名)', cohort: '2013', industry: '金融/投资', company: '某基金', wechat: 'zhangwei88' },
    ])
    expect(second.updated).toBe(1)
    expect(second.created).toBe(0)
    expect(store.getSnapshot().people).toHaveLength(1)
  })

  it('同名同届但微信号不同 → 两个人', async () => {
    const { store } = await makeStore()
    store.importRoster([
      { name: '张伟', cohort: '2012', industry: '半导体/集成电路', company: '华虹', wechat: 'zw_a' },
      { name: '张伟', cohort: '2012', industry: '金融/投资', company: '某基金', wechat: 'zw_b' },
    ])
    expect(store.getSnapshot().people).toHaveLength(2)
  })
})

describe('补录微信号', () => {
  it('补上之后不算缺失', async () => {
    const { store } = await makeStore()
    store.importRoster([{ name: '张伟', cohort: '2012', industry: '半导体/集成电路', company: '华虹' }])
    const person = store.getSnapshot().people[0]
    const result = store.setPersonWechat(person.id, 'zhangwei88')
    expect(result.ok).toBe(true)
    expect(store.getSnapshot().people[0].wechat).toBe('zhangwei88')
  })

  it('微信号已被别人占用时拒绝', async () => {
    const { store } = await makeStore()
    store.importRoster([
      { name: '张伟', cohort: '2012', industry: '半导体/集成电路', company: '华虹', wechat: 'dup_wx' },
      { name: '李雷', cohort: '2015', industry: '生物医药/医疗', company: '某资本' },
    ])
    const second = store.getSnapshot().people[1]
    const result = store.setPersonWechat(second.id, 'DUP_WX')
    expect(result.ok).toBe(false)
    expect(result.error).toContain('张伟')
  })
})

describe('保存冲突', () => {
  it('409 时重新加载最新快照并标记 conflict，不静默丢改动', async () => {
    const { store, repository } = await makeStore()
    const fresh = createEmptySnapshot({ ...DEFAULT_EVENT })
    const conflict = Object.assign(new Error('commit conflict'), { status: 409 })
    repository.save = async () => {
      throw conflict
    }
    repository.load = async () => ({
      ...fresh,
      participants: [],
      people: [],
      settings: { ...DEFAULT_EVENT, eventName: '别人刚改的' },
    })
    store.updateSettings({ eventName: '我改的' })
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(store.getSyncState()).toBe('conflict')
    expect(store.getSnapshot().settings.eventName).toBe('别人刚改的')
  })
})

describe('语言不成为隔阂', () => {
  it('用英文填的标签会存成中文常量，能和中文用户匹配', async () => {
    const { store } = await makeStore()

    const zh = await store.register({
      ...input,
      name: '中文甲',
      wechat: 'wx_zh',
      industry: '半导体/集成电路',
      needTypes: ['找合作'],
      interests: {
        bizCollab: ['技术合作'],
        bizEvent: ['技术沙龙'],
        socialCollab: [],
        socialEvent: [],
      },
    })
    const en = await store.register({
      ...input,
      name: 'English Bob',
      wechat: 'wx_en',
      industry: 'Semiconductors' as unknown as RegisterInput['industry'],
      needTypes: ['Partnership'] as unknown as RegisterInput['needTypes'],
      interests: {
        bizCollab: ['Tech collaboration'],
        bizEvent: ['Tech salon'],
        socialCollab: [],
        socialEvent: [],
      },
    })
    expect(zh.ok && en.ok).toBe(true)
    if (!zh.ok || !en.ok) return

    const people = store.getSnapshot().participants
    const bob = people.find((p) => p.name === 'English Bob')!
    // 存储层只剩中文常量
    expect(bob.industry).toBe('半导体/集成电路')
    expect(bob.needTypes).toEqual(['找合作'])
    expect(bob.interests.bizCollab).toEqual(['技术合作'])

    // 匹配能对上
    const { scoreMatch } = await import('../domain/matching')
    const zhPerson = people.find((p) => p.name === '中文甲')!
    const result = scoreMatch(zhPerson, bob)
    expect(result.score).toBeGreaterThan(0)
    expect(result.reasonDetails.some((r) => r.kind === 'bizCollab')).toBe(true)
  })
})
