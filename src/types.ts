export type NeedType =
  | '找合作'
  | '招人'
  | '找工作'
  | '找技术伙伴'
  | '找投资'
  | '找客户'
  | '其他'

export interface Consent {
  publishIndustry: boolean
  publishCompany: boolean
  publishContact: boolean
}

/** 「如果这次促成了一次商务合作，我愿意贡献什么」 */
export interface Contribution {
  types: string[]
  form: string
  note: string
}

export interface Participant {
  id: string
  code: string
  name: string
  cohort: string
  program: string
  company: string
  city: string
  industry: string
  keywords: string[]
  needTypes: NeedType[]
  needText: string
  contact: string
  consent: Consent
  contrib: Contribution
  kids: number
  dietary: string
  registeredAt: string
  checkedInAt: string | null
}

export interface NeedPost {
  id: string
  authorId: string | null
  authorName: string
  type: NeedType
  text: string
  contact: string
  createdAt: string
  helpers: string[]
}

export type SuggestCat =
  | '现场形式'
  | '社交链接'
  | '餐饮'
  | '亲子'
  | '组织与志愿者'
  | '宣传与报名'
  | '其他'

export type SuggestStatus = '待处理' | '计划中' | '已采纳' | '暂不采纳'

export interface Suggestion {
  id: string
  cat: SuggestCat
  text: string
  author: string
  anonymous: boolean
  createdAt: string
  votes: number
  status: SuggestStatus
  reply: string
  repliedAt: string | null
}

export interface EventSettings {
  eventName: string
  eventDate: string
  venue: string
  tables: number
  seatsPerTable: number
  rounds: number
}

export interface AppState {
  version: number
  demo: boolean
  participants: Participant[]
  needs: NeedPost[]
  suggestions: Suggestion[]
  settings: EventSettings
}
