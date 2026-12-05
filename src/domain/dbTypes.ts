/**
 * 由 db/schema.sql 自动生成，不要手改。
 * 重新生成：npm run gen:types
 */

export const INDUSTRY = [
  "半导体/集成电路",
  "生物医药/医疗",
  "金融/投资",
  "制造业/工业",
  "信息技术/软件",
  "人工智能/数据",
  "能源/碳中和",
  "咨询/法律",
  "学术/科研",
  "文化/传媒",
  "教育/培训",
  "其他",
] as const
export type Industry = (typeof INDUSTRY)[number]

export const NEED_TYPE = [
  "找合作",
  "招人",
  "找工作",
  "找技术伙伴",
  "找投资",
  "找客户",
  "拓展交友圈",
  "其他",
] as const
export type NeedType = (typeof NEED_TYPE)[number]

export const CONTRIB_TYPE = [
  "行业资源引荐",
  "客户 / 渠道对接",
  "技术咨询",
  "投融资资源",
  "招聘岗位",
  "场地 / 活动支持",
  "媒体曝光",
  "导师 / 经验分享",
  "资金赞助",
] as const
export type ContribType = (typeof CONTRIB_TYPE)[number]

export const CONTRIB_FORM = [
  "无偿帮忙",
  "介绍费 / 佣金",
  "按项目付费",
  "股权 / 合作分成",
  "视情况再谈",
] as const
export type ContribForm = (typeof CONTRIB_FORM)[number]

export const SUGGEST_CAT = [
  "现场形式",
  "社交链接",
  "餐饮",
  "亲子",
  "组织与志愿者",
  "宣传与报名",
  "其他",
] as const
export type SuggestCat = (typeof SUGGEST_CAT)[number]

export const SUGGEST_STATUS = [
  "待处理",
  "计划中",
  "已采纳",
  "暂不采纳",
] as const
export type SuggestStatus = (typeof SUGGEST_STATUS)[number]

export const COMPANY_STAGE = [
  "大型企业",
  "中小企业",
  "初创公司",
  "自己创业",
  "投资机构",
  "高校 / 科研",
  "政府 / 非营利",
  "自由职业",
  "学生",
] as const
export type CompanyStage = (typeof COMPANY_STAGE)[number]

export interface EventsRow {
  readonly id: string | null
  readonly slug: string
  readonly name: string
  readonly startsAt: string
  readonly venue: string
  readonly tables: number
  readonly seatsPerTable: number
  readonly rounds: number
  readonly createdAt: string
}

export interface ParticipantsRow {
  readonly id: string | null
  readonly eventId: string
  readonly code: string
  readonly name: string
  readonly cohort: number
  readonly program: string
  readonly company: string
  readonly city: string
  readonly industry: Industry
  readonly keywords: readonly string[]
  readonly needTypes: readonly NeedType[]
  readonly needText: string
  readonly contact: string
  readonly title: string
  readonly companyStage: CompanyStage
  readonly isFounder: boolean
  readonly hasStartupIdea: boolean
  readonly startupIdeaNote: string
  readonly bizCollab: readonly string[]
  readonly bizEvent: readonly string[]
  readonly socialCollab: readonly string[]
  readonly socialEvent: readonly string[]
  readonly interestsAll: readonly string[] | null
  readonly publishIndustry: boolean
  readonly publishCompany: boolean
  readonly publishContact: boolean
  readonly contribTypes: readonly ContribType[]
  readonly contribForm: ContribForm | null
  readonly contribNote: string
  readonly kids: number
  readonly dietary: string
  readonly registeredAt: string
  readonly checkedInAt: string | null
}

export interface NeedsRow {
  readonly id: string | null
  readonly eventId: string
  readonly authorId: string | null
  readonly authorName: string
  readonly type: NeedType
  readonly body: string
  readonly contact: string
  readonly createdAt: string
}

export interface NeedHelpersRow {
  readonly needId: string
  readonly helper: string
  readonly createdAt: string
}

export interface SuggestionsRow {
  readonly id: string | null
  readonly eventId: string
  readonly category: SuggestCat
  readonly body: string
  readonly authorName: string
  readonly anonymous: boolean
  readonly status: SuggestStatus
  readonly reply: string
  readonly repliedAt: string | null
  readonly createdAt: string
}

export interface SuggestionVotesRow {
  readonly suggestionId: string
  readonly voterToken: string
  readonly createdAt: string
}

export interface LedgerRow {
  readonly id: string | null
  readonly eventId: string
  readonly entryDate: string
  readonly direction: string
  readonly category: string
  readonly amount: number
  readonly note: string
  readonly createdBy: string
  readonly createdAt: string
}

export interface EventExtrasRow {
  readonly eventSlug: string | null
  readonly data: unknown
  readonly updatedAt: string
}

export interface PeopleRow {
  readonly id: string | null
  readonly data: unknown
  readonly updatedAt: string
}
