import { useSyncExternalStore } from 'react'
import type {
  AppState,
  Contribution,
  NeedPost,
  NeedType,
  Participant,
  SuggestCat,
  SuggestStatus,
  Suggestion,
} from './types'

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
  contrib?: Contribution
}

const SEED: SeedPerson[] = [
  { name: '陈思远', cohort: '2012', program: '材料科学与工程', company: '中芯国际', city: '上海', industry: '半导体/集成电路', keywords: ['光刻胶', '薄膜工艺'], needTypes: ['找技术伙伴'], needText: '在找做先进封装材料的高校课题组，想联合申报项目。', contact: 'chen_sy_demo', kids: 0, dietary: '', contrib: { types: ['行业资源引荐', '技术咨询'], form: '无偿帮忙', note: '可以帮忙对接中芯的封装材料验证线，前提是技术指标对得上。' } },
  { name: '林雨桐', cohort: '2015', program: '生物医药', company: '药明康德', city: '苏州', industry: '生物医药/医疗', keywords: ['临床前', 'CRO'], needTypes: ['找合作'], needText: '希望对接做 ADC 药物偶联的早期团队。', contact: 'lin_yt_demo', kids: 1, dietary: '素食', contrib: { types: ['客户 / 渠道对接'], form: '按项目付费', note: '可以开放临床前 CRO 的绿色通道，按项目报价。' } },
  { name: '周子航', cohort: '2010', program: '经济学/金融', company: '中金公司', city: '上海', industry: '金融/投资', keywords: ['并购', '二级市场'], needTypes: ['找投资'], needText: '在看半导体设备赛道的成长期项目。', contact: 'zhou_zh_demo', kids: 2, dietary: '' },
  { name: '王可欣', cohort: '2018', program: '计算机科学', company: '字节跳动', city: '上海', industry: '人工智能/数据', keywords: ['推荐系统', 'LLM 应用'], needTypes: ['招人'], needText: '团队在招多模态算法工程师，欢迎校友内推。', contact: 'wang_kx_demo', kids: 0, dietary: '', contrib: { types: ['招聘岗位'], form: '无偿帮忙', note: '内推不看简历池，校友直接进面。' } },
  { name: '赵一鸣', cohort: '2008', program: '机械工程', company: '上汽集团', city: '上海', industry: '制造业/工业', keywords: ['新能源', '供应链'], needTypes: ['找合作'], needText: '在找汽车电子领域的二级供应商。', contact: 'zhao_ym_demo', kids: 1, dietary: '不吃海鲜' },
  { name: '孙梦琪', cohort: '2016', program: '能源工程', company: '宁德时代', city: '宁德', industry: '能源/碳中和', keywords: ['储能', '电池管理'], needTypes: ['找技术伙伴'], needText: '储能 BMS 方向，希望找算法背景的校友合作。', contact: 'sun_mq_demo', kids: 0, dietary: '', contrib: { types: ['技术咨询', '行业资源引荐'], form: '股权 / 合作分成', note: '如果方向契合，可以谈联合开发与分成。' } },
  { name: '李明轩', cohort: '2013', program: '法学', company: '君合律师事务所', city: '上海', industry: '咨询/法律', keywords: ['跨境合规', 'GDPR'], needTypes: ['找客户'], needText: '为中资企业出海提供数据合规服务。', contact: 'li_mx_demo', kids: 0, dietary: '', contrib: { types: ['技术咨询'], form: '按项目付费', note: '校友首次咨询免费 30 分钟。' } },
  { name: '何雨萱', cohort: '2019', program: '传媒/传播', company: '小红书', city: '上海', industry: '文化/传媒', keywords: ['内容运营', '品牌'], needTypes: ['找工作'], needText: '在看品牌市场方向的机会，消费品行业优先。', contact: 'he_yx_demo', kids: 0, dietary: '' },
  { name: '郑凯文', cohort: '2011', program: '电子工程/微电子', company: 'ASML', city: '上海', industry: '半导体/集成电路', keywords: ['光刻', '设备'], needTypes: ['找合作'], needText: '关注国内光刻配套产业链，愿意做技术顾问。', contact: 'zheng_kw_demo', kids: 2, dietary: '' },
  { name: '吴静怡', cohort: '2017', program: '教育学', company: '华东师范大学', city: '上海', industry: '教育/培训', keywords: ['国际教育', '课程设计'], needTypes: [], needText: '', contact: 'wu_jy_demo', kids: 1, dietary: '素食' },
  { name: '冯浩然', cohort: '2009', program: '化学工程', company: '巴斯夫', city: '上海', industry: '制造业/工业', keywords: ['材料', '化工'], needTypes: ['招人'], needText: '招高分子材料方向的研发工程师。', contact: 'feng_hr_demo', kids: 0, dietary: '', contrib: { types: ['招聘岗位', '行业资源引荐'], form: '无偿帮忙', note: '可以带校友参观巴斯夫上海创新园。' } },
  { name: '许清越', cohort: '2020', program: '数学/统计', company: '蚂蚁集团', city: '杭州', industry: '人工智能/数据', keywords: ['风控', '数据治理'], needTypes: ['找合作'], needText: '在做跨境支付风控，想认识银行侧校友。', contact: 'xu_qy_demo', kids: 0, dietary: '' },
]

const EMPTY_CONTRIB: Contribution = { types: [], form: '', note: '' }

const SEED_SUGGESTIONS: Array<{
  cat: SuggestCat
  text: string
  author: string
  anonymous: boolean
  votes: number
  status: SuggestStatus
  reply: string
  daysAgo: number
}> = [
  { cat: '现场形式', text: '减少轮番上台讲话，改成每人 3 分钟的闪电分享，只讲「我在做什么 / 我需要什么」。40 多岁的人坐着听两小时也累，年轻人感受只会更强。', author: '张靖 08 材料', anonymous: false, votes: 12, status: '已采纳', reply: '下一届按这个方向改流程：致辞压到 15 分钟，闪电分享 8 人 × 3 分钟，已写进流程表。', daysAgo: 1 },
  { cat: '社交链接', text: '名帖上加行业和关键词标签，现场一眼识别同行，不用一个个问「你是做什么的」。', author: '李月', anonymous: false, votes: 9, status: '计划中', reply: '报名表已加行业 + 关键词字段，名帖模板会按行业分色打印。', daysAgo: 1 },
  { cat: '餐饮', text: '等餐时间太长，饿着肚子听分享体验很差。建议餐前置，或者分批上菜，用换桌把等待填满。', author: '', anonymous: true, votes: 6, status: '待处理', reply: '', daysAgo: 1 },
  { cat: '亲子', text: '带小朋友来很好，但小朋友没事做，家长也没法安心交流。建议单独设儿童区，配志愿者陪玩。', author: '王可欣', anonymous: false, votes: 4, status: '已采纳', reply: '下一届设儿童区，按 1 位志愿者看 5 个孩子配人手，另加小朋友登台环节。', daysAgo: 1 },
  { cat: '组织与志愿者', text: '希望能公开志愿者分工和工时，大家才知道自己能接什么。现在「欢迎参与」太笼统了，不知道从哪下手。', author: '', anonymous: true, votes: 3, status: '待处理', reply: '', daysAgo: 1 },
]

function seedState(): AppState {
  const now = Date.now()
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
    contrib: p.contrib ?? EMPTY_CONTRIB,
    kids: p.kids,
    dietary: p.dietary,
    registeredAt: new Date(now - (SEED.length - SEED.indexOf(p)) * 3600_000).toISOString(),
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

  const suggestions: Suggestion[] = SEED_SUGGESTIONS.map((s) => ({
    id: uid(),
    cat: s.cat,
    text: s.text,
    author: s.author,
    anonymous: s.anonymous,
    createdAt: new Date(now - s.daysAgo * 86400_000).toISOString(),
    votes: s.votes,
    status: s.status,
    reply: s.reply,
    repliedAt: s.reply ? new Date(now - s.daysAgo * 86400_000 + 3600_000).toISOString() : null,
  }))

  return {
    version: 1,
    demo: true,
    participants,
    needs,
    suggestions,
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

/** 兼容老数据：补齐后来新增的字段 */
function normalize(s: AppState): AppState {
  return {
    ...s,
    suggestions: Array.isArray(s.suggestions) ? s.suggestions : [],
    participants: (s.participants ?? []).map((p) => ({
      ...p,
      contrib: p.contrib ?? EMPTY_CONTRIB,
    })),
  }
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return seedState()
    const parsed = JSON.parse(raw) as AppState
    if (!parsed || !Array.isArray(parsed.participants)) return seedState()
    // 演示数据可以直接刷新，避免看到的是旧版演示
    if (parsed.demo && !Array.isArray(parsed.suggestions)) return seedState()
    return normalize(parsed)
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
  contrib: Contribution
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
    contrib: {
      types: input.contrib.types,
      form: input.contrib.form,
      note: input.contrib.note.trim(),
    },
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

/* ---------------- 建议区 ---------------- */

export function addSuggestion(input: {
  cat: SuggestCat
  text: string
  author: string
  anonymous: boolean
}): void {
  const item: Suggestion = {
    id: uid(),
    cat: input.cat,
    text: input.text.trim(),
    author: input.anonymous ? '' : input.author.trim(),
    anonymous: input.anonymous,
    createdAt: new Date().toISOString(),
    votes: 0,
    status: '待处理',
    reply: '',
    repliedAt: null,
  }
  commit({ ...state, suggestions: [item, ...state.suggestions] })
}

export function voteSuggestion(id: string): void {
  commit({
    ...state,
    suggestions: state.suggestions.map((s) => (s.id === id ? { ...s, votes: s.votes + 1 } : s)),
  })
}

export function setSuggestionStatus(id: string, status: SuggestStatus): void {
  commit({
    ...state,
    suggestions: state.suggestions.map((s) => (s.id === id ? { ...s, status } : s)),
  })
}

export function replySuggestion(id: string, reply: string): void {
  commit({
    ...state,
    suggestions: state.suggestions.map((s) =>
      s.id === id
        ? { ...s, reply: reply.trim(), repliedAt: new Date().toISOString() }
        : s,
    ),
  })
}

export function deleteSuggestion(id: string): void {
  commit({ ...state, suggestions: state.suggestions.filter((s) => s.id !== id) })
}

/* ---------------- 设置与数据 ---------------- */

export function updateSettings(patch: Partial<AppState['settings']>): void {
  commit({ ...state, settings: { ...state.settings, ...patch } })
}

export function clearDemo(): void {
  commit({ ...state, demo: false, participants: [], needs: [], suggestions: [] })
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
    commit(
      normalize({
        version: 1,
        demo: false,
        participants: parsed.participants,
        needs: Array.isArray(parsed.needs) ? parsed.needs : [],
        suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions : [],
        settings: parsed.settings ?? state.settings,
      }),
    )
    return { ok: true, message: '导入成功' }
  } catch (e) {
    return { ok: false, message: '解析失败：' + String(e) }
  }
}
