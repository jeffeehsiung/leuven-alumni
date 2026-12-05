import { useSyncExternalStore } from 'react'
import type { AppState, NeedPost, NeedType, Participant } from './types'

const KEY = 'leuven-alumni-ops-v1'

export function uid(): string {
  return Math.random().toString(36).slice(2, 10)
}

export function makeCode(n: number): string {
  return 'L-' + String(n).padStart(3, '0')
}

interface SeedPerson {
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
  kids: number
  dietary: string
}

const SEED: SeedPerson[] = [
  { name: '陈思远', cohort: '2012', program: '材料科学与工程', company: '中芯国际', city: '上海', industry: '半导体/集成电路', keywords: ['光刻胶', '薄膜工艺'], needTypes: ['找技术伙伴'], needText: '在找做先进封装材料的高校课题组，想联合申报项目。', contact: 'chen_sy_demo', kids: 0, dietary: '' },
  { name: '林雨桐', cohort: '2015', program: '生物医药', company: '药明康德', city: '苏州', industry: '生物医药/医疗', keywords: ['临床前', 'CRO'], needTypes: ['找合作'], needText: '希望对接做 ADC 药物偶联的早期团队。', contact: 'lin_yt_demo', kids: 1, dietary: '素食' },
  { name: '周子航', cohort: '2010', program: '经济学/金融', company: '中金公司', city: '上海', industry: '金融/投资', keywords: ['并购', '二级市场'], needTypes: ['找投资'], needText: '在看半导体设备赛道的成长期项目。', contact: 'zhou_zh_demo', kids: 2, dietary: '' },
  { name: '王可欣', cohort: '2018', program: '计算机科学', company: '字节跳动', city: '上海', industry: '人工智能/数据', keywords: ['推荐系统', 'LLM 应用'], needTypes: ['招人'], needText: '团队在招多模态算法工程师，欢迎校友内推。', contact: 'wang_kx_demo', kids: 0, dietary: '' },
  { name: '赵一鸣', cohort: '2008', program: '机械工程', company: '上汽集团', city: '上海', industry: '制造业/工业', keywords: ['新能源', '供应链'], needTypes: ['找合作'], needText: '在找汽车电子领域的二级供应商。', contact: 'zhao_ym_demo', kids: 1, dietary: '不吃海鲜' },
  { name: '孙梦琪', cohort: '2016', program: '能源工程', company: '宁德时代', city: '宁德', industry: '能源/碳中和', keywords: ['储能', '电池管理'], needTypes: ['找技术伙伴'], needText: '储能 BMS 方向，希望找算法背景的校友合作。', contact: 'sun_mq_demo', kids: 0, dietary: '' },
  { name: '李明轩', cohort: '2013', program: '法学', company: '君合律师事务所', city: '上海', industry: '咨询/法律', keywords: ['跨境合规', 'GDPR'], needTypes: ['找客户'], needText: '为中资企业出海提供数据合规服务。', contact: 'li_mx_demo', kids: 0, dietary: '' },
  { name: '何雨萱', cohort: '2019', program: '传媒/传播', company: '小红书', city: '上海', industry: '文化/传媒', keywords: ['内容运营', '品牌'], needTypes: ['找工作'], needText: '在看品牌市场方向的机会，消费品行业优先。', contact: 'he_yx_demo', kids: 0, dietary: '' },
  { name: '郑凯文', cohort: '2011', program: '电子工程/微电子', company: 'ASML', city: '上海', industry: '半导体/集成电路', keywords: ['光刻', '设备'], needTypes: ['找合作'], needText: '关注国内光刻配套产业链，愿意做技术顾问。', contact: 'zheng_kw_demo', kids: 2, dietary: '' },
  { name: '吴静怡', cohort: '2017', program: '教育学', company: '华东师范大学', city: '上海', industry: '教育/培训', keywords: ['国际教育', '课程设计'], needTypes: [], needText: '', contact: 'wu_jy_demo', kids: 1, dietary: '素食' },
  { name: '冯浩然', cohort: '2009', program: '化学工程', company: '巴斯夫', city: '上海', industry: '制造业/工业', keywords: ['材料', '化工'], needTypes: ['招人'], needText: '招高分子材料方向的研发工程师。', contact: 'feng_hr_demo', kids: 0, dietary: '' },
  { name: '许清越', cohort: '2020', program: '数学/统计', company: '蚂蚁集团', city: '杭州', industry: '人工智能/数据', keywords: ['风控', '数据治理'], needTypes: ['找合作'], needText: '在做跨境支付风控，想认识银行侧校友。', contact: 'xu_qy_demo', kids: 0, dietary: '' },
]

function seedState(): AppState {
  const participants: Participant[] = SEED.map((p) => ({
    id: uid(),
    code: makeCode(SEED.indexOf(p) + 1),
    name: p.name,
    cohort: p.cohort,
    program: p.program,
    company: p.company,
    city: p.city,
    industry: p.industry,
    keywords: p.keywords,
    needTypes: p.needTypes,
    needText: p.needText,
    contact: p.contact,
    consent: { publishIndustry: true, publishCompany: true, publishContact: false },
    kids: p.kids,
    dietary: p.dietary,
    registeredAt: new Date(Date.now() - (SEED.length - SEED.indexOf(p)) * 3600_000).toISOString(),
    checkedInAt: null,
  }))

  const needs: NeedPost[] = participants
    .filter((p) => p.needText && p.needTypes.length > 0)
    .slice(0, 5)
    .map((p) => ({
      id: uid(),
      authorId: p.id,
      authorName: p.name,
      type: p.needTypes[0],
      text: p.needText,
      contact: p.contact,
      createdAt: p.registeredAt,
      helpers: [],
    }))

  return {
    version: 1,
    demo: true,
    participants,
    needs,
    settings: {
      eventName: '鲁汶大学上海校友会 · 年度聚会',
      eventDate: '2027-06-12',
      venue: '上海 · 虹口',
      tables: 6,
      seatsPerTable: 4,
      rounds: 3,
    },
  }
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return seedState()
    const parsed = JSON.parse(raw) as AppState
    if (!parsed || !Array.isArray(parsed.participants)) return seedState()
    return parsed
  } catch {
    return seedState()
  }
}

let state: AppState = load()
const listeners = new Set<() => void>()

function emit(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    /* ignore quota errors */
  }
  listeners.forEach((fn) => fn())
}

export function getState(): AppState {
  return state
}

export function subscribe(fn: () => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export function useApp(): AppState {
  return useSyncExternalStore(subscribe, getState, getState)
}

function commit(next: AppState): void {
  state = next
  emit()
}

export interface RegisterInput {
  name: string
  cohort: string
  program: string
  company: string
  city: string
  industry: string
  keywords: string
  needTypes: NeedType[]
  needText: string
  contact: string
  kids: number
  dietary: string
  consent: { publishIndustry: boolean; publishCompany: boolean; publishContact: boolean }
}

export function addParticipant(input: RegisterInput): Participant {
  const max = state.participants.reduce((acc, p) => {
    const n = Number(p.code.replace('L-', ''))
    return Number.isFinite(n) && n > acc ? n : acc
  }, 0)
  const person: Participant = {
    id: uid(),
    code: makeCode(max + 1),
    name: input.name.trim(),
    cohort: input.cohort.trim(),
    program: input.program,
    company: input.company.trim(),
    city: input.city.trim(),
    industry: input.industry,
    keywords: input.keywords
      .split(/[,，、\s]+/)
      .map((s) => s.trim())
      .filter(Boolean),
    needTypes: input.needTypes,
    needText: input.needText.trim(),
    contact: input.contact.trim(),
    consent: input.consent,
    kids: input.kids,
    dietary: input.dietary,
    registeredAt: new Date().toISOString(),
    checkedInAt: null,
  }
  commit({ ...state, participants: [...state.participants, person] })
  if (person.needText && person.needTypes.length > 0) {
    addNeed({
      authorId: person.id,
      authorName: person.name,
      type: person.needTypes[0],
      text: person.needText,
      contact: person.contact,
    })
  }
  return person
}

export function deleteParticipant(id: string): void {
  commit({
    ...state,
    participants: state.participants.filter((p) => p.id !== id),
    needs: state.needs.filter((n) => n.authorId !== id),
  })
}

export function toggleCheckIn(id: string): void {
  commit({
    ...state,
    participants: state.participants.map((p) =>
      p.id === id ? { ...p, checkedInAt: p.checkedInAt ? null : new Date().toISOString() } : p,
    ),
  })
}

export function addNeed(input: {
  authorId: string | null
  authorName: string
  type: NeedType
  text: string
  contact: string
}): void {
  const post: NeedPost = {
    id: uid(),
    authorId: input.authorId,
    authorName: input.authorName || '匿名校友',
    type: input.type,
    text: input.text.trim(),
    contact: input.contact.trim(),
    createdAt: new Date().toISOString(),
    helpers: [],
  }
  commit({ ...state, needs: [post, ...state.needs] })
}

export function helpNeed(id: string, who: string): void {
  commit({
    ...state,
    needs: state.needs.map((n) =>
      n.id === id && !n.helpers.includes(who) ? { ...n, helpers: [...n.helpers, who] } : n,
    ),
  })
}

export function updateSettings(patch: Partial<AppState['settings']>): void {
  commit({ ...state, settings: { ...state.settings, ...patch } })
}

export function clearDemo(): void {
  commit({ ...state, demo: false, participants: [], needs: [] })
}

export function resetToDemo(): void {
  commit(seedState())
}

export function importState(json: string): { ok: boolean; message: string } {
  try {
    const parsed = JSON.parse(json) as AppState
    if (!parsed || !Array.isArray(parsed.participants)) {
      return { ok: false, message: '文件格式不对：缺少 participants 数组' }
    }
    commit({
      version: 1,
      demo: false,
      participants: parsed.participants,
      needs: Array.isArray(parsed.needs) ? parsed.needs : [],
      settings: parsed.settings ?? state.settings,
    })
    return { ok: true, message: '导入成功' }
  } catch (e) {
    return { ok: false, message: '解析失败：' + String(e) }
  }
}
