/**
 * 应用状态容器（单例 Store + Observer 模式）。
 *
 * 结构：
 *   Repository（异步端口） ──load──> Snapshot（不可变）
 *        ▲                              │
 *        └────── save（fire & forget）───┘
 *
 * 为什么不用 Context + useReducer：
 * 1. 快照可以整体序列化，天然支持导出/导入/回放；
 * 2. 订阅粒度是"整棵状态"，状态本身很小，比拆分 selector 更简单可靠；
 * 3. 测试时注入 MemoryRepository 即可，不需要渲染任何组件。
 */
import { useSyncExternalStore } from 'react'
import { DEFAULT_EVENT } from '../domain/config'
import {
  formatRegistrationCode,
  isoNow,
  newNeedId,
  newParticipantId,
  newSuggestionId,
  sequenceOf,
} from '../domain/ids'
import type {
  PersonRecord,
  AppSnapshot,
  EventItem,
  EventRecap,
  LedgerCategory,
  FeedbackResponse,
  NeedPost,
  NotificationLog,
  SponsorInquiry,
  SponsorStatus,
  NeedType,
  Participant,
  RegisterInput,
  SuggestCat,
  SuggestStatus,
  Suggestion,
} from '../domain/models'
import { fail, ok, type Result } from '../domain/result'
import { validateRegistration, type ValidationIssue, type ValidRegistration } from '../domain/validation'
import { createRepository } from '../data/createRepository'
import { migrateSnapshot } from '../data/migrate'
import type { Repository } from '../data/repository'
import { createEmptySnapshot, createSeedSnapshot } from '../data/seed'

type Listener = () => void

/** idle = 已同步；saving = 正在写；error = 写失败（数据仍在内存里） */
export type SyncState = 'idle' | 'saving' | 'error' | 'conflict'

export class AppStore {
  private snapshot: AppSnapshot
  private ready = false
  private sync: SyncState = 'idle'
  private initialized = false
  private readonly listeners = new Set<Listener>()

  constructor(
    private readonly repository: Repository = createRepository(),
    private readonly clock: () => Date = () => new Date(),
  ) {
    this.snapshot = createEmptySnapshot({ ...DEFAULT_EVENT })
  }

  /** 必须保持引用稳定：useSyncExternalStore 用它判断是否重渲染 */
  readonly getSnapshot = (): AppSnapshot => this.snapshot

  readonly getReady = (): boolean => this.ready

  readonly getSyncState = (): SyncState => this.sync

  readonly subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private notify(): void {
    for (const listener of this.listeners) listener()
  }

  /** 幂等：React StrictMode 会调用两次 effect */
  async init(): Promise<void> {
    if (this.initialized) return
    this.initialized = true
    try {
      const loaded = await this.repository.load()
      this.snapshot = loaded ?? createSeedSnapshot(this.clock())
      this.sync = 'idle'
    } catch (error) {
      console.error('[store] load failed, fallback to seed:', error)
      this.snapshot = createSeedSnapshot(this.clock())
      this.sync = 'error'
    }
    this.ready = true
    this.notify()
  }

  private commit(next: AppSnapshot): void {
    this.snapshot = next
    this.notify()
    this.sync = 'saving'
    this.notify()
    void this.repository
      .save(next)
      .then(() => {
        this.sync = 'idle'
        this.notify()
      })
      .catch(async (error) => {
        console.error('[store] save failed:', error)
        const status = (error as { status?: number }).status
        if (status === 409) {
          // 乐观锁冲突：别人先写入了，重新拉取最新快照，避免覆盖。
          // 明确告诉用户「这次没保存上」，而不是静默把界面回滚。
          try {
            const latest = await this.repository.load()
            if (latest) this.snapshot = latest
          } catch {
            /* ignore */
          }
          this.sync = 'conflict'
          this.notify()
          setTimeout(() => {
            if (this.sync === 'conflict') {
              this.sync = 'idle'
              this.notify()
            }
          }, 5000)
          return
        }
        this.sync = 'error'
        this.notify()
      })
  }

  /** 时间 O(N)，N = 已报名人数 */
  private nextSequence(): number {
    let max = 0
    for (const person of this.snapshot.participants) {
      const sequence = sequenceOf(person.code)
      if (sequence !== null && sequence > max) max = sequence
    }
    return max + 1
  }

  /**
   * 报名。
   * 远端模式下由数据库原子分配编号（并发安全）；本地模式退回同步分配。
   */
  async register(input: RegisterInput): Promise<Result<Participant, readonly ValidationIssue[]>> {
    const validated = validateRegistration(input)
    if (!validated.ok) return fail(validated.error)
    const value = validated.value

    if (this.repository.createParticipant) {
      try {
        const person = await this.repository.createParticipant({ ...value, keywords: value.keywords.join(', ') })
        const createdNeeds: readonly NeedPost[] =
          person.needText.length > 0 && person.needTypes.length > 0
            ? [this.buildNeed(person, person.needTypes[0])]
            : []

        // 关键：报名已经由 /api/register 写进数据库了，这里必须用**服务端最新快照**做底，
        // 否则拿到的是报名前的 rev，PUT 必然 409（每个报名都会撞一次）。
        let base = this.snapshot
        try {
          const latest = await this.repository.load()
          if (latest) base = latest
        } catch {
          /* 拉取失败就退回内存快照 */
        }
        const hasPerson = base.participants.some((item) => item.id === person.id)
        this.commit({
          ...this.withPersonRecord(base, person),
          participants: hasPerson ? base.participants : [...base.participants, person],
          needs: [...createdNeeds, ...base.needs],
        })
        return ok(person)
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        return fail([{ field: 'form', message: '提交失败，请稍后重试（' + message + '）' }])
      }
    }

    const person = this.buildParticipant(value)
    const createdNeeds: readonly NeedPost[] =
      person.needText.length > 0 && person.needTypes.length > 0
        ? [this.buildNeed(person, person.needTypes[0])]
        : []

    this.commit({
      ...this.withPersonRecord(this.snapshot, person),
      participants: [...this.snapshot.participants, person],
      needs: [...createdNeeds, ...this.snapshot.needs],
    })

    return ok(person)
  }

  /** 报名成功后，把资料同步进校友名录（同一人只留一条） */
  private withPersonRecord(snapshot: AppSnapshot, person: Participant): AppSnapshot {
    const now = isoNow(this.clock)
    const wechat = person.wechat.trim().toLowerCase()
    const index = wechat
      ? snapshot.people.findIndex((item) => item.wechat.toLowerCase() === wechat)
      : snapshot.people.findIndex((item) => item.name === person.name && item.cohort === person.cohort)
    const base = index >= 0 ? snapshot.people[index] : null
    const record: PersonRecord = {
      id: base?.id ?? 'p-' + newParticipantId().slice(0, 8),
      name: person.name,
      alias: base?.alias ?? '',
      cohort: person.cohort,
      industry: person.industry,
      company: person.company,
      title: person.title,
      email: person.email || base?.email || '',
      wechat: person.wechat || base?.wechat || '',
      contact: person.contact || base?.contact || '',
      keywords: person.keywords,
      needTypes: person.needTypes,
      needText: person.needText,
      interests: person.interests,
      contrib: person.contrib,
      consent: person.consent,
      updatedAt: now,
      claimedAt: base?.claimedAt ?? now,
      source: base?.source ?? 'registration',
    }
    const people = [...snapshot.people]
    if (index >= 0) people[index] = record
    else people.push(record)
    return { ...snapshot, people }
  }

  private buildParticipant(value: ValidRegistration): Participant {
    const taken = this.snapshot.participants.filter(
      (p) => p.status === 'pending' || p.status === 'confirmed' || p.status === 'waitlisted',
    ).length
    const isFull = taken >= this.snapshot.settings.capacity

    return {
      id: newParticipantId(),
      personId: '',
      code: formatRegistrationCode(this.nextSequence()),
      name: value.name,
      cohort: value.cohort,
      program: value.program,
      title: value.title.trim(),
      company: value.company.trim(),
      companyStage: value.companyStage,
      isFounder: value.isFounder,
      hasStartupIdea: value.hasStartupIdea,
      startupIdeaNote: value.startupIdeaNote.trim(),
      wechat: value.wechat.trim(),
      interests: value.interests,
      city: value.city.trim(),
      industry: value.industry,
      keywords: value.keywords,
      needTypes: value.needTypes,
      needText: value.needText.trim(),
      contact: value.contact.trim(),
      email: value.email.trim(),
      consent: value.consent,
      contrib: { ...value.contrib, note: value.contrib.note.trim() },
      kids: value.kids,
      dietary: value.dietary,
      registeredAt: isoNow(this.clock),
      checkedInAt: null,
      status: isFull ? 'waitlisted' : 'pending',
    }
  }

  private buildNeed(person: Participant, type: NeedType): NeedPost {
    return {
      id: newNeedId(),
      authorId: person.id,
      authorName: person.name,
      type,
      text: person.needText,
      contact: person.contact,
      createdAt: person.registeredAt,
      helpers: [],
    }
  }

  confirmParticipant(id: string): void {
    this.commit({
      ...this.snapshot,
      participants: this.snapshot.participants.map((p) =>
        p.id === id ? { ...p, status: 'confirmed' } : p,
      ),
    })
  }

  rejectParticipant(id: string): void {
    this.commit({
      ...this.snapshot,
      participants: this.snapshot.participants.map((p) =>
        p.id === id ? { ...p, status: 'rejected' } : p,
      ),
    })
  }

  proposeEvent(input: {
    title: string
    date: string
    venue: string
    capacity: number
    kind: string
    summary: string
    hostName: string
    hostContact: string
  }): EventItem {
    const event: EventItem = {
      id: 'ev-' + newParticipantId().slice(0, 8),
      slug: input.title.trim().toLowerCase().replace(/\s+/g, '-').slice(0, 40) || 'event',
      title: input.title.trim(),
      date: input.date,
      venue: input.venue.trim(),
      status: 'proposed',
      summary: input.summary.trim(),
      capacity: Math.max(1, Math.trunc(input.capacity)),
      recap: null,
      kind: input.kind,
      hostName: input.hostName.trim() || '匿名校友',
      hostContact: input.hostContact.trim(),
    posterStyle: '',

    theme: '',

    greeting: '',

    checkInTime: '',

    startTime: '',

    endTime: '',

    dressCode: '',

    notes: '',
    }
    this.commit({ ...this.snapshot, events: [...this.snapshot.events, event] })
    return event
  }

  /** 直接创建一场已上架的活动（智能导入 / 管理者手动添加） */
  createEvent(input: {
    title: string
    date: string
    venue: string
    capacity: number
    kind: string
    summary: string
    hostName: string
    hostContact: string
  }): EventItem {
    const event: EventItem = {
      id: 'ev-' + newParticipantId().slice(0, 8),
      slug: (input.title.trim().toLowerCase().replace(/\s+/g, '-') || 'event').slice(0, 40),
      title: input.title.trim(),
      date: input.date,
      venue: input.venue.trim(),
      status: 'upcoming',
      summary: input.summary.trim(),
      capacity: Math.max(1, Math.trunc(input.capacity) || 20),
      recap: null,
      kind: input.kind,
      hostName: input.hostName.trim() || '校友会',
      hostContact: input.hostContact.trim(),
      theme: '',
      greeting: '',
      checkInTime: '',
      startTime: '',
      endTime: '',
      dressCode: '',
      notes: '',
      posterStyle: '',
    }
    this.commit({ ...this.snapshot, events: [...this.snapshot.events, event] })
    return event
  }

  /**
   * 批量导入校友到**名录**（不是直接报名）。
   * 导入后他们在报名页可以搜到自己，一键带出资料。
   */
  importRoster(
    entries: readonly {
      name: string
      cohort: string
      industry: string
      company: string
      wechat?: string
    }[],
  ): { created: number; updated: number } {
    const now = isoNow(this.clock)
    const people = [...this.snapshot.people]
    let created = 0
    let updated = 0

    for (const entry of entries) {
      const wechat = (entry.wechat ?? '').toLowerCase()
      const index = people.findIndex((person) =>
        wechat
          ? person.wechat.toLowerCase() === wechat
          : person.name === entry.name && person.cohort === entry.cohort,
      )
      if (index >= 0) {
        people[index] = {
          ...people[index],
          wechat: people[index].wechat || entry.wechat || '',
          industry: people[index].industry || entry.industry,
          company: people[index].company || entry.company,
          updatedAt: now,
        }
        updated += 1
        continue
      }
      people.push({
        id: 'p-' + newParticipantId().slice(0, 8),
        name: entry.name,
        alias: '',
        cohort: entry.cohort,
        industry: entry.industry,
        company: entry.company,
        title: '',
        email: '',
        wechat: entry.wechat ?? '',
        contact: '',
        keywords: [],
        needTypes: [],
        needText: '',
        interests: { bizCollab: [], bizEvent: [], socialCollab: [], socialEvent: [] },
        contrib: { types: [], form: '', note: '' },
        consent: { publishIndustry: true, publishCompany: true, publishContact: false },
        updatedAt: now,
        claimedAt: '',
        source: 'import',
      })
      created += 1
    }

    this.commit({ ...this.snapshot, people })
    return { created, updated }
  }

  /**
   * 本人认领名录里的那一行，补全微信号与资料。
   * 和报名不同：不产生报名记录，只是把名录补全。
   */
  claimPerson(
    personId: string,
    patch: {
      wechat: string
      title: string
      company: string
      industry: string
      keywords: readonly string[]
      needTypes: PersonRecord['needTypes']
      needText: string
    },
  ): { ok: boolean; error?: string } {
    const wechat = patch.wechat.trim()
    if (!wechat) return { ok: false, error: '请填写微信号，用来确认这行是你' }
    const clash = this.snapshot.people.find(
      (person) => person.id !== personId && person.wechat.toLowerCase() === wechat.toLowerCase(),
    )
    if (clash) return { ok: false, error: `这个微信号已经是「${clash.name}」的，请确认` }

    const now = isoNow(this.clock)
    const people = this.snapshot.people.map((person) =>
      person.id === personId
        ? { ...person, ...patch, wechat, updatedAt: now, claimedAt: now }
        : person,
    )
    this.commit({ ...this.snapshot, people })
    return { ok: true }
  }

  /** 补录 / 修改某个人的微信号；重复会被拒绝 */
  setPersonWechat(id: string, raw: string): { ok: boolean; error?: string } {
    const wechat = raw.trim()
    if (wechat) {
      const normalized = wechat.toLowerCase()
      const clash = this.snapshot.people.find(
        (person) => person.id !== id && person.wechat.toLowerCase() === normalized,
      )
      if (clash) return { ok: false, error: `这个微信号已经是「${clash.name}」的` }
    }
    const people = this.snapshot.people.map((person) =>
      person.id === id ? { ...person, wechat, updatedAt: isoNow(this.clock) } : person,
    )
    this.commit({ ...this.snapshot, people })
    return { ok: true }
  }

  /** 在某场活动里，用名录里的资料报名 */
  async registerFromPerson(
    personId: string,
    extra: Partial<RegisterInput> = {},
  ): Promise<Result<Participant, readonly ValidationIssue[]>> {
    const person = this.snapshot.people.find((item) => item.id === personId)
    if (!person) return fail([{ field: 'form', message: '名录里没找到这个人' }])
    return this.register({
      name: person.name,
      cohort: person.cohort,
      program: '',
      title: person.title,
      company: person.company,
      companyStage: '大型企业',
      isFounder: false,
      hasStartupIdea: false,
      startupIdeaNote: '',
      city: '上海',
      industry: person.industry,
      keywords: person.keywords.join('、'),
      interests: person.interests,
      needTypes: person.needTypes,
      needText: person.needText,
      contact: person.contact,
      email: person.email,
      wechat: person.wechat,
      kids: 0,
      dietary: '',
      contrib: person.contrib,
      consent: person.consent,
      ...extra,
    })
  }

  /** 把名录里的信息同步成报名资料 / 或把报名写回名录 */
  upsertPersonFromParticipant(person: Participant): void {
    const now = isoNow(this.clock)
    const index = person.personId
      ? this.snapshot.people.findIndex((item) => item.id === person.personId)
      : this.snapshot.people.findIndex(
          (item) => item.name === person.name && item.cohort === person.cohort,
        )
    const record: PersonRecord = {
      id: index >= 0 ? this.snapshot.people[index].id : 'p-' + newParticipantId().slice(0, 8),
      name: person.name,
      alias: index >= 0 ? this.snapshot.people[index].alias : '',
      wechat: person.wechat,
      claimedAt: index >= 0 ? this.snapshot.people[index].claimedAt : now,
      cohort: person.cohort,
      industry: person.industry,
      company: person.company,
      title: person.title,
      email: person.email,
      contact: person.contact,
      keywords: person.keywords,
      needTypes: person.needTypes,
      needText: person.needText,
      interests: person.interests,
      contrib: person.contrib,
      consent: person.consent,
      updatedAt: now,
      source: index >= 0 ? this.snapshot.people[index].source : 'registration',
    }
    const people = [...this.snapshot.people]
    if (index >= 0) people[index] = record
    else people.push(record)
    this.commit({ ...this.snapshot, people })
  }

  /**
   * 校友自己改资料。只改允许改的字段，编号与状态不动。
   * 需求墙上的帖子跟着重建，保证「名帖墙写什么，需求墙就是什么」。
   */
  updateProfile(
    id: string,
    patch: {
      keywords: readonly string[]
      needTypes: Participant['needTypes']
      needText: string
      title: string
      company: string
      industry: string
      wechat: string
      interests: Participant['interests']
      contrib: Participant['contrib']
      consent: Participant['consent']
    },
  ): void {
    const participants = this.snapshot.participants.map((person) =>
      person.id === id ? ({ ...person, ...patch } as Participant) : person,
    )
    const updated = participants.find((person) => person.id === id)
    if (!updated) return

    const others = this.snapshot.needs.filter((need) => need.authorId !== id)
    const rebuilt =
      updated.needText.trim() && updated.needTypes.length > 0
        ? updated.needTypes.map((type) => this.buildNeed(updated, type))
        : []

    // 名录里的同一人也跟着更新，下次报名能带出最新资料
    const next = this.withPersonRecord({ ...this.snapshot, participants, needs: [...rebuilt, ...others] }, updated)
    this.commit(next)
  }

  /** 更新活动详情（海报上要展示的那些字段） */
  updateEventDetails(
    id: string,
    patch: Partial<
      Pick<
        EventItem,
        'theme' | 'greeting' | 'checkInTime' | 'startTime' | 'endTime' | 'dressCode' | 'notes' | 'venue' | 'hostName'
      >
    >,
  ): void {
    const events = this.snapshot.events.map((event) =>
      event.id === id ? { ...event, ...patch } : event,
    )
    this.commit({ ...this.snapshot, events })
  }

  /** 记住某场活动选定的海报风格 */
  setEventPosterStyle(id: string, styleId: string): void {
    const events = this.snapshot.events.map((event) =>
      event.id === id ? { ...event, posterStyle: styleId } : event,
    )
    this.commit({ ...this.snapshot, events })
  }

  approveEvent(id: string): void {
    this.commit({
      ...this.snapshot,
      events: this.snapshot.events.map((event) =>
        event.id === id ? { ...event, status: 'upcoming' } : event,
      ),
    })
  }

  removeEvent(id: string): void {
    this.commit({ ...this.snapshot, events: this.snapshot.events.filter((event) => event.id !== id) })
  }

  addLedgerEntry(input: {
    date: string
    category: LedgerCategory
    direction: 'income' | 'expense'
    amount: number
    note: string
    createdBy: string
  }): void {
    const entry = {
      ...input,
      amount: Math.abs(input.amount),
      id: newSuggestionId(),
      createdAt: isoNow(this.clock),
    }
    this.commit({ ...this.snapshot, ledger: [entry, ...this.snapshot.ledger] })
  }

  removeLedgerEntry(id: string): void {
    this.commit({ ...this.snapshot, ledger: this.snapshot.ledger.filter((entry) => entry.id !== id) })
  }

  updateEventRecap(eventId: string, patch: Partial<EventRecap>): void {
    this.commit({
      ...this.snapshot,
      events: this.snapshot.events.map((event) => {
        if (event.id !== eventId) return event
        const base: EventRecap = event.recap ?? {
          text: '', netdiskUrl: '', netdiskCode: '', photoCount: 0, highlights: [],
        }
        return { ...event, recap: { ...base, ...patch } }
      }),
    })
  }

  addFeedback(input: Omit<FeedbackResponse, 'id' | 'createdAt'>): void {
    const entry: FeedbackResponse = {
      ...input,
      id: newSuggestionId(),
      createdAt: isoNow(this.clock),
    }
    this.commit({ ...this.snapshot, feedback: [entry, ...this.snapshot.feedback] })
  }

  addSponsor(
    input: Omit<SponsorInquiry, 'id' | 'createdAt' | 'status' | 'followUpNote' | 'updatedAt'> & {
      readonly status?: SponsorStatus
    },
  ): void {
    const now = isoNow(this.clock)
    const entry: SponsorInquiry = {
      ...input,
      id: newSuggestionId(),
      status: input.status ?? 'new',
      followUpNote: '',
      createdAt: now,
      updatedAt: now,
    }
    this.commit({ ...this.snapshot, sponsors: [entry, ...this.snapshot.sponsors] })
  }

  setSponsorStatus(id: string, status: SponsorStatus, note?: string): void {
    const now = isoNow(this.clock)
    this.commit({
      ...this.snapshot,
      sponsors: this.snapshot.sponsors.map((item) =>
        item.id === id
          ? { ...item, status, followUpNote: note ?? item.followUpNote, updatedAt: now }
          : item,
      ),
    })
  }

  updateSponsorNote(id: string, note: string): void {
    const now = isoNow(this.clock)
    this.commit({
      ...this.snapshot,
      sponsors: this.snapshot.sponsors.map((item) =>
        item.id === id ? { ...item, followUpNote: note, updatedAt: now } : item,
      ),
    })
  }

  addNotification(input: Omit<NotificationLog, 'id' | 'createdAt'>): void {
    const entry: NotificationLog = {
      ...input,
      id: newSuggestionId(),
      createdAt: isoNow(this.clock),
    }
    this.commit({ ...this.snapshot, notifications: [entry, ...this.snapshot.notifications] })
  }

  removeParticipant(id: string): void {
    this.commit({
      ...this.snapshot,
      participants: this.snapshot.participants.filter((p) => p.id !== id),
      needs: this.snapshot.needs.filter((n) => n.authorId !== id),
    })
  }

  toggleCheckIn(id: string): void {
    const now = isoNow(this.clock)
    this.commit({
      ...this.snapshot,
      participants: this.snapshot.participants.map((p) =>
        p.id === id ? { ...p, checkedInAt: p.checkedInAt ? null : now } : p,
      ),
    })
  }

  addNeed(input: {
    authorId: string | null
    authorName: string
    type: NeedType
    text: string
    contact: string
  }): void {
    const post: NeedPost = {
      id: newNeedId(),
      authorId: null,
      authorName: input.authorName.trim() || '匿名校友',
      type: input.type,
      text: input.text.trim(),
      contact: input.contact.trim(),
      createdAt: isoNow(this.clock),
      helpers: [],
    }
    this.commit({ ...this.snapshot, needs: [post, ...this.snapshot.needs] })
  }

  helpNeed(id: string, who: string): void {
    const helper = who.trim()
    if (!helper) return
    this.commit({
      ...this.snapshot,
      needs: this.snapshot.needs.map((need) =>
        need.id === id && !need.helpers.includes(helper)
          ? { ...need, helpers: [...need.helpers, helper] }
          : need,
      ),
    })
  }

  addSuggestion(input: {
    cat: SuggestCat
    text: string
    author: string
    anonymous: boolean
  }): void {
    const suggestion: Suggestion = {
      id: newSuggestionId(),
      cat: input.cat,
      text: input.text.trim(),
      author: input.anonymous ? '' : input.author.trim(),
      anonymous: input.anonymous,
      createdAt: isoNow(this.clock),
      votes: 0,
      status: '待处理',
      reply: '',
      repliedAt: null,
    }
    this.commit({ ...this.snapshot, suggestions: [suggestion, ...this.snapshot.suggestions] })
  }

  voteSuggestion(id: string): void {
    this.commit({
      ...this.snapshot,
      suggestions: this.snapshot.suggestions.map((s) =>
        s.id === id ? { ...s, votes: s.votes + 1 } : s,
      ),
    })
  }

  setSuggestionStatus(id: string, status: SuggestStatus): void {
    this.commit({
      ...this.snapshot,
      suggestions: this.snapshot.suggestions.map((s) => (s.id === id ? { ...s, status } : s)),
    })
  }

  replySuggestion(id: string, reply: string): void {
    const now = isoNow(this.clock)
    this.commit({
      ...this.snapshot,
      suggestions: this.snapshot.suggestions.map((s) =>
        s.id === id ? { ...s, reply: reply.trim(), repliedAt: now } : s,
      ),
    })
  }

  removeSuggestion(id: string): void {
    this.commit({
      ...this.snapshot,
      suggestions: this.snapshot.suggestions.filter((s) => s.id !== id),
    })
  }

  updateSettings(patch: Partial<AppSnapshot['settings']>): void {
    this.commit({ ...this.snapshot, settings: { ...this.snapshot.settings, ...patch } })
  }

  clearAll(): void {
    this.commit({
      ...this.snapshot,
      demo: false,
      participants: [],
      needs: [],
      suggestions: [],
      feedback: [],
      sponsors: [],
    })
  }

  resetDemo(): void {
    // 演示数据只重置活动数据，校友名录是真实资产，必须保留
    this.commit({ ...createSeedSnapshot(this.clock()), people: this.snapshot.people })
  }

  exportSnapshot(): AppSnapshot {
    return this.snapshot
  }

  importSnapshot(json: string): { ok: boolean; message: string } {
    try {
      const parsed: unknown = JSON.parse(json)
      const next = migrateSnapshot(parsed, () => createSeedSnapshot(this.clock()))
      this.commit({ ...next, demo: false })
      return { ok: true, message: `导入成功：${next.participants.length} 位校友` }
    } catch (error) {
      return { ok: false, message: '解析失败：' + String(error) }
    }
  }
}

/** 全局单例：默认落 localStorage */
export const store = new AppStore()

export function useApp(): AppSnapshot {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
}

export function useStoreStatus(): { ready: boolean; sync: SyncState } {
  const ready = useSyncExternalStore(store.subscribe, store.getReady, store.getReady)
  const sync = useSyncExternalStore(store.subscribe, store.getSyncState, store.getSyncState)
  return { ready, sync }
}

/* ---------------- 绑定到单例的用例函数（页面直接调用） ---------------- */

export const addParticipant = (input: RegisterInput): Promise<Result<Participant, readonly ValidationIssue[]>> =>
  store.register(input)

export const deleteParticipant = (id: string): void => store.removeParticipant(id)
export const confirmParticipant = (id: string): void => store.confirmParticipant(id)
export const updateEventRecap = (eventId: string, patch: Parameters<AppStore['updateEventRecap']>[1]): void =>
  store.updateEventRecap(eventId, patch)
export const rejectParticipant = (id: string): void => store.rejectParticipant(id)
export const addFeedback = (input: Parameters<AppStore['addFeedback']>[0]): void =>
  store.addFeedback(input)
export const addSponsor = (input: Parameters<AppStore['addSponsor']>[0]): void =>
  store.addSponsor(input)
export const setSponsorStatus = (id: string, status: SponsorStatus, note?: string): void =>
  store.setSponsorStatus(id, status, note)
export const updateSponsorNote = (id: string, note: string): void =>
  store.updateSponsorNote(id, note)
export const addNotification = (input: Parameters<AppStore['addNotification']>[0]): void =>
  store.addNotification(input)
export const toggleCheckIn = (id: string): void => store.toggleCheckIn(id)
export const addNeed = (input: Parameters<AppStore['addNeed']>[0]): void => store.addNeed(input)
export const helpNeed = (id: string, who: string): void => store.helpNeed(id, who)
export const addSuggestion = (input: Parameters<AppStore['addSuggestion']>[0]): void =>
  store.addSuggestion(input)
export const voteSuggestion = (id: string): void => store.voteSuggestion(id)
export const setSuggestionStatus = (id: string, status: SuggestStatus): void =>
  store.setSuggestionStatus(id, status)
export const replySuggestion = (id: string, reply: string): void => store.replySuggestion(id, reply)
export const deleteSuggestion = (id: string): void => store.removeSuggestion(id)
export const updateSettings = (patch: Partial<AppSnapshot['settings']>): void =>
  store.updateSettings(patch)
export const proposeEvent = (input: Parameters<AppStore['proposeEvent']>[0]): EventItem =>
  store.proposeEvent(input)
export const approveEvent = (id: string): void => store.approveEvent(id)
export const createEvent = (input: Parameters<AppStore['createEvent']>[0]): EventItem =>
  store.createEvent(input)
export const setEventPosterStyle = (id: string, styleId: string): void =>
  store.setEventPosterStyle(id, styleId)
export const updateEventDetails = (id: string, patch: Parameters<AppStore['updateEventDetails']>[1]): void =>
  store.updateEventDetails(id, patch)
export const importRoster = (entries: Parameters<AppStore['importRoster']>[0]) =>
  store.importRoster(entries)
export const updateProfile = (id: string, patch: Parameters<AppStore['updateProfile']>[1]): void =>
  store.updateProfile(id, patch)
export const registerFromPerson = (personId: string, extra?: Parameters<AppStore['registerFromPerson']>[1]) =>
  store.registerFromPerson(personId, extra)
export const setPersonWechat = (id: string, wechat: string) => store.setPersonWechat(id, wechat)
export const claimPerson = (id: string, patch: Parameters<AppStore['claimPerson']>[1]) =>
  store.claimPerson(id, patch)
export const removeEvent = (id: string): void => store.removeEvent(id)
export const addLedgerEntry = (input: Parameters<AppStore['addLedgerEntry']>[0]): void =>
  store.addLedgerEntry(input)
export const removeLedgerEntry = (id: string): void => store.removeLedgerEntry(id)
export const clearDemo = (): void => store.clearAll()
export const resetToDemo = (): void => store.resetDemo()
export const importState = (json: string): { ok: boolean; message: string } =>
  store.importSnapshot(json)
