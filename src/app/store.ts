/**
 * 应用状态容器（单例 Store + Observer 模式）。
 *
 * 结构：
 *   Snapshot（不可变） ──commit──> Repository（持久化）
 *        │
 *        └──notify──> React（useSyncExternalStore）
 *
 * 为什么不用 Context + useReducer：
 * 1. 快照可以整体序列化，天然支持导出/导入/回放；
 * 2. 订阅粒度是"整棵状态"，但状态本身很小，比拆分 selector 更简单可靠；
 * 3. 测试时注入 MemoryRepository 即可，不需要渲染任何组件。
 */
import { useSyncExternalStore } from 'react'
import { validateRegistration, type ValidationIssue } from '../domain/validation'
import {
  formatRegistrationCode,
  isoNow,
  newNeedId,
  newParticipantId,
  newSuggestionId,
  sequenceOf,
} from '../domain/ids'
import type {
  AppSnapshot,
  NeedPost,
  NeedType,
  Participant,
  RegisterInput,
  SuggestCat,
  SuggestStatus,
  Suggestion,
} from '../domain/models'
import { fail, ok, type Result } from '../domain/result'
import { migrateSnapshot } from '../data/migrate'
import { LocalStorageRepository } from '../data/localRepository'
import type { Repository } from '../data/repository'
import { createSeedSnapshot } from '../data/seed'

type Listener = () => void

export class AppStore {
  private snapshot: AppSnapshot
  private readonly listeners = new Set<Listener>()

  constructor(
    private readonly repository: Repository = new LocalStorageRepository(),
    private readonly clock: () => Date = () => new Date(),
  ) {
    this.snapshot = this.repository.load() ?? createSeedSnapshot(this.clock())
  }

  /** 必须保持引用稳定：useSyncExternalStore 用它判断是否重渲染 */
  readonly getSnapshot = (): AppSnapshot => this.snapshot

  readonly subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private commit(next: AppSnapshot): void {
    this.snapshot = next
    this.repository.save(next)
    for (const listener of this.listeners) listener()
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

  /** 时间 O(1)（不含一次 commit 的 O(N) 拷贝），失败时返回结构化错误 */
  register(input: RegisterInput): Result<Participant, readonly ValidationIssue[]> {
    const validated = validateRegistration(input)
    if (!validated.ok) return fail(validated.error)

    const value = validated.value
    const person: Participant = {
      id: newParticipantId(),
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
      interests: value.interests,
      city: value.city.trim(),
      industry: value.industry,
      keywords: value.keywords,
      needTypes: value.needTypes,
      needText: value.needText.trim(),
      contact: value.contact.trim(),
      consent: value.consent,
      contrib: { ...value.contrib, note: value.contrib.note.trim() },
      kids: value.kids,
      dietary: value.dietary,
      registeredAt: isoNow(this.clock),
      checkedInAt: null,
    }

    const createdNeeds: readonly NeedPost[] =
      person.needText.length > 0 && person.needTypes.length > 0
        ? [this.buildNeed(person, person.needTypes[0])]
        : []

    this.commit({
      ...this.snapshot,
      participants: [...this.snapshot.participants, person],
      needs: [...createdNeeds, ...this.snapshot.needs],
    })

    return ok(person)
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

  /** 清空所有业务数据，保留活动设置 */
  clearAll(): void {
    this.commit({
      ...this.snapshot,
      demo: false,
      participants: [],
      needs: [],
      suggestions: [],
    })
  }

  resetDemo(): void {
    this.commit(createSeedSnapshot(this.clock()))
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

/* ---------------- 绑定到单例的用例函数（页面直接调用） ---------------- */

export const addParticipant = (input: RegisterInput): Result<Participant, readonly ValidationIssue[]> =>
  store.register(input)

export const deleteParticipant = (id: string): void => store.removeParticipant(id)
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
export const clearDemo = (): void => store.clearAll()
export const resetToDemo = (): void => store.resetDemo()
export const importState = (json: string): { ok: boolean; message: string } =>
  store.importSnapshot(json)
