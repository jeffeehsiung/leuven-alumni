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
  settings: EventSettings
}
