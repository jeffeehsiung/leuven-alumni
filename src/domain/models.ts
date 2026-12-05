/**
 * 领域模型（纯类型，无行为）。
 * 全部 immutable：任何"修改"都产生新对象，便于 React 做引用比较与快照回放。
 */
import type {
  CompanyStage,
  LedgerCategory,
  ParticipantStatus,
  SponsorStatus,
  ContribForm,
  ContribType,
  Industry,
  NeedType,
  SuggestCat,
  SuggestStatus,
} from './config'
import type { NeedId, ParticipantId, RegistrationCode, SuggestionId } from './ids'

export type {
  CompanyStage, ContribForm, ContribType, Industry, LedgerCategory, NeedType,
  ParticipantStatus, SponsorStatus, SuggestCat, SuggestStatus,
}

export interface Consent {
  readonly publishIndustry: boolean
  readonly publishCompany: boolean
  readonly publishContact: boolean
}

export interface Contribution {
  readonly types: readonly ContribType[]
  readonly form: ContribForm | ''
  readonly note: string
}

/** 四个兴趣维度：两个有目的、两个没目的 */
export interface Interests {
  readonly bizCollab: readonly string[]
  readonly bizEvent: readonly string[]
  readonly socialCollab: readonly string[]
  readonly socialEvent: readonly string[]
}

export const EMPTY_INTERESTS: Interests = {
  bizCollab: [],
  bizEvent: [],
  socialCollab: [],
  socialEvent: [],
}

export interface Participant {
  /** 对应校友名录里的那个人；空表示还没建档 */
  readonly personId: string
  readonly id: ParticipantId
  readonly code: RegistrationCode
  readonly name: string
  readonly cohort: string
  readonly program: string
  /** 职位 */
  readonly title: string
  readonly company: string
  readonly companyStage: CompanyStage
  readonly isFounder: boolean
  readonly hasStartupIdea: boolean
  readonly startupIdeaNote: string
  readonly city: string
  readonly industry: Industry
  readonly keywords: readonly string[]
  readonly interests: Interests
  readonly needTypes: readonly NeedType[]
  readonly needText: string
  readonly contact: string
  /** 报名确认邮件的收件地址；不对外公开 */
  readonly email: string
  /** 微信号：校友唯一标识，名录按它去重 */
  readonly wechat: string
  readonly consent: Consent
  readonly contrib: Contribution
  readonly kids: number
  readonly dietary: string
  readonly registeredAt: string
  readonly checkedInAt: string | null
  readonly status: ParticipantStatus
}

export interface NeedPost {
  readonly id: NeedId
  readonly authorId: ParticipantId | null
  readonly authorName: string
  readonly type: NeedType
  readonly text: string
  readonly contact: string
  readonly createdAt: string
  readonly helpers: readonly string[]
}

export interface Suggestion {
  readonly id: SuggestionId
  readonly cat: SuggestCat
  readonly text: string
  readonly author: string
  readonly anonymous: boolean
  readonly createdAt: string
  readonly votes: number
  readonly status: SuggestStatus
  readonly reply: string
  readonly repliedAt: string | null
}

export interface EventRecap {
  readonly text: string
  /** 百度网盘链接与提取码 */
  readonly netdiskUrl: string
  readonly netdiskCode: string
  readonly photoCount: number
  readonly highlights: readonly string[]
  /** 多个相册时用这个（组织者常常发两三个链接） */
  readonly links?: readonly { readonly url: string; readonly code: string }[]
}

/**
 * 校友名录：一个人只存一份，跨活动复用。
 * 活动报名（Participant）是「这个人参加了这一场」，两者分开。
 */
export interface PersonRecord {
  readonly id: string
  readonly name: string
  /** 微信群里的备注名 / 花名，用于让人搜到自己 */
  readonly alias: string
  readonly cohort: string
  readonly industry: string
  readonly company: string
  readonly title: string
  readonly email: string
  readonly wechat: string
  readonly contact: string
  readonly keywords: readonly string[]
  readonly needTypes: readonly NeedType[]
  readonly needText: string
  readonly interests: Interests
  readonly contrib: Contribution
  readonly consent: Consent
  readonly updatedAt: string
  /** 本人认领并补全过的时间；空串 = 只是被导入的占位 */
  readonly claimedAt: string
  readonly source: 'import' | 'registration'
}

export interface EventItem {
  readonly id: string
  readonly slug: string
  readonly title: string
  /** 英文标题/地点/简介：英文模式优先显示，留空则用中文 */
  readonly titleEn?: string
  readonly venueEn?: string
  readonly summaryEn?: string
  readonly date: string
  readonly venue: string
  readonly summary: string
  readonly capacity: number
  readonly recap: EventRecap | null
  /** 活动形态与发起人：校友自建活动由这里区分 */
  readonly kind: string
  readonly hostName: string
  readonly hostContact: string
  /** 海报用的补充信息（北京时间的时刻、着装、注意事项等） */
  readonly theme: string
  readonly greeting: string
  readonly checkInTime: string
  readonly startTime: string
  readonly endTime: string
  readonly dressCode: string
  readonly notes: string
  /** 该活动固定使用的海报风格 id；空 = 按活动 id 自动分配 */
  readonly posterStyle: string
  /** upcoming / past / proposed（校友发起待审核） */
  readonly status: 'upcoming' | 'past' | 'proposed'
}

export interface FeedbackResponse {
  readonly id: string
  readonly eventId: string
  readonly participantId: string | null
  readonly attended: boolean
  readonly goalScore: number
  readonly businessDeal: 'yes' | 'maybe' | 'no'
  readonly circleScore: number
  readonly icebreakScore: number
  readonly canHelp: string
  readonly suggestion: string
  readonly createdAt: string
}

export interface SponsorInquiry {
  readonly id: string
  readonly company: string
  readonly contact: string
  readonly tier: string
  readonly amount: number
  /** 赞助商 Logo 图片地址（可选），确认后会出现在活动海报上 */
  readonly logoUrl: string
  readonly status: SponsorStatus
  readonly followUpNote: string
  readonly updatedAt: string
  readonly message: string
  readonly createdAt: string
}

export interface LedgerEntry {
  readonly id: string
  readonly date: string
  readonly category: LedgerCategory
  readonly direction: 'income' | 'expense'
  readonly amount: number
  readonly note: string
  readonly createdBy: string
  readonly createdAt: string
}

export interface NotificationLog {
  readonly id: string
  readonly channel: string
  readonly title: string
  readonly body: string
  readonly ok: boolean
  readonly createdAt: string
}

export interface EventSettings {
  /** 英文活动名与地点：英文模式下优先显示，留空则用中文 */
  readonly eventNameEn?: string
  readonly venueEn?: string
  readonly eventName: string
  readonly eventDate: string
  readonly venue: string
  readonly tables: number
  readonly seatsPerTable: number
  readonly rounds: number
  readonly capacity: number
}

/** 全局快照：应用状态的唯一真源，任何变更都整份替换 */
export interface AppSnapshot {
  readonly version: number
  readonly demo: boolean
  readonly people: readonly PersonRecord[]
  readonly participants: readonly Participant[]
  readonly needs: readonly NeedPost[]
  readonly suggestions: readonly Suggestion[]
  readonly settings: EventSettings
  /** 乐观锁版本号：并发写入时用于检测冲突 */
  readonly rev: number
  readonly events: readonly EventItem[]
  readonly feedback: readonly FeedbackResponse[]
  readonly sponsors: readonly SponsorInquiry[]
  readonly notifications: readonly NotificationLog[]
  readonly ledger: readonly LedgerEntry[]
}

export type AppState = AppSnapshot

/** 报名表单的领域输入（已从 UI 表单剥离） */
export interface RegisterInput {
  readonly name: string
  readonly cohort: string
  readonly program: string
  readonly title: string
  readonly company: string
  readonly companyStage: CompanyStage
  readonly isFounder: boolean
  readonly hasStartupIdea: boolean
  readonly startupIdeaNote: string
  readonly city: string
  readonly industry: string
  readonly keywords: string
  readonly interests: Interests
  readonly needTypes: readonly NeedType[]
  readonly needText: string
  readonly contact: string
  readonly email: string
  /** 微信号：校友唯一标识，名录按它去重 */
  readonly wechat: string
  readonly kids: number
  readonly dietary: string
  readonly contrib: Contribution
  readonly consent: Consent
}
