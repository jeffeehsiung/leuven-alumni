/**
 * 演示数据（fixtures）。
 * 注意：这里只是"D 阶数据"，不含任何真实个人信息，可以直接清空。
 */
import { DEFAULT_EVENT, NO_CONTRIB_FORM, STORAGE, type ContribType } from '../domain/config'
import { formatRegistrationCode, isoNow, newNeedId, newParticipantId, newSuggestionId } from '../domain/ids'
import type { AppSnapshot, Contribution, NeedPost, Participant, Suggestion } from '../domain/models'

interface SeedPerson {
  readonly name: string
  readonly cohort: string
  readonly program: string
  readonly company: string
  readonly city: string
  readonly industry: Participant['industry']
  readonly keywords: readonly string[]
  readonly needTypes: Participant['needTypes']
  readonly needText: string
  readonly contact: string
  readonly kids: number
  readonly dietary: string
  readonly contrib?: { readonly types: readonly ContribType[]; readonly note: string }
}

const EMPTY_CONTRIB: Contribution = { types: [], form: NO_CONTRIB_FORM, note: '' }

const PEOPLE: readonly SeedPerson[] = [
  { name: '陈思远', cohort: '2012', program: '材料科学与工程', company: '中芯国际', city: '上海', industry: '半导体/集成电路', keywords: ['光刻胶', '薄膜工艺'], needTypes: ['找技术伙伴'], needText: '在找做先进封装材料的高校课题组，想联合申报项目。', contact: 'chen_sy_demo', kids: 0, dietary: '', contrib: { types: ['行业资源引荐', '技术咨询'], note: '可以帮忙对接中芯的封装材料验证线，前提是技术指标对得上。' } },
  { name: '林雨桐', cohort: '2015', program: '生物医药', company: '药明康德', city: '苏州', industry: '生物医药/医疗', keywords: ['临床前', 'CRO'], needTypes: ['找合作'], needText: '希望对接做 ADC 药物偶联的早期团队。', contact: 'lin_yt_demo', kids: 1, dietary: '素食', contrib: { types: ['客户 / 渠道对接'], note: '可以开放临床前 CRO 的绿色通道，按项目报价。' } },
  { name: '周子航', cohort: '2010', program: '经济学/金融', company: '中金公司', city: '上海', industry: '金融/投资', keywords: ['并购', '二级市场'], needTypes: ['找投资'], needText: '在看半导体设备赛道的成长期项目。', contact: 'zhou_zh_demo', kids: 2, dietary: '' },
  { name: '王可欣', cohort: '2018', program: '计算机科学', company: '字节跳动', city: '上海', industry: '人工智能/数据', keywords: ['推荐系统', 'LLM 应用'], needTypes: ['招人'], needText: '团队在招多模态算法工程师，欢迎校友内推。', contact: 'wang_kx_demo', kids: 0, dietary: '', contrib: { types: ['招聘岗位'], note: '内推不看简历池，校友直接进面。' } },
  { name: '赵一鸣', cohort: '2008', program: '机械工程', company: '上汽集团', city: '上海', industry: '制造业/工业', keywords: ['新能源', '供应链'], needTypes: ['找合作'], needText: '在找汽车电子领域的二级供应商。', contact: 'zhao_ym_demo', kids: 1, dietary: '不吃海鲜' },
  { name: '孙梦琪', cohort: '2016', program: '能源工程', company: '宁德时代', city: '宁德', industry: '能源/碳中和', keywords: ['储能', '电池管理'], needTypes: ['找技术伙伴'], needText: '储能 BMS 方向，希望找算法背景的校友合作。', contact: 'sun_mq_demo', kids: 0, dietary: '', contrib: { types: ['技术咨询', '行业资源引荐'], note: '如果方向契合，可以谈联合开发与分成。' } },
  { name: '李明轩', cohort: '2013', program: '法学', company: '君合律师事务所', city: '上海', industry: '咨询/法律', keywords: ['跨境合规', 'GDPR'], needTypes: ['找客户'], needText: '为中资企业出海提供数据合规服务。', contact: 'li_mx_demo', kids: 0, dietary: '', contrib: { types: ['技术咨询'], note: '校友首次咨询免费 30 分钟。' } },
  { name: '何雨萱', cohort: '2019', program: '传媒/传播', company: '小红书', city: '上海', industry: '文化/传媒', keywords: ['内容运营', '品牌'], needTypes: ['找工作'], needText: '在看品牌市场方向的机会，消费品行业优先。', contact: 'he_yx_demo', kids: 0, dietary: '' },
  { name: '郑凯文', cohort: '2011', program: '电子工程/微电子', company: 'ASML', city: '上海', industry: '半导体/集成电路', keywords: ['光刻', '设备'], needTypes: ['找合作'], needText: '关注国内光刻配套产业链，愿意做技术顾问。', contact: 'zheng_kw_demo', kids: 2, dietary: '' },
  { name: '吴静怡', cohort: '2017', program: '教育学', company: '华东师范大学', city: '上海', industry: '教育/培训', keywords: ['国际教育', '课程设计'], needTypes: [], needText: '', contact: 'wu_jy_demo', kids: 1, dietary: '素食' },
  { name: '冯浩然', cohort: '2009', program: '化学工程', company: '巴斯夫', city: '上海', industry: '制造业/工业', keywords: ['材料', '化工'], needTypes: ['招人'], needText: '招高分子材料方向的研发工程师。', contact: 'feng_hr_demo', kids: 0, dietary: '', contrib: { types: ['招聘岗位', '行业资源引荐'], note: '可以带校友参观巴斯夫上海创新园。' } },
  { name: '许清越', cohort: '2020', program: '数学/统计', company: '蚂蚁集团', city: '杭州', industry: '人工智能/数据', keywords: ['风控', '数据治理'], needTypes: ['找合作'], needText: '在做跨境支付风控，想认识银行侧校友。', contact: 'xu_qy_demo', kids: 0, dietary: '' },
]

interface SeedSuggestion {
  readonly cat: Suggestion['cat']
  readonly text: string
  readonly author: string
  readonly anonymous: boolean
  readonly votes: number
  readonly status: Suggestion['status']
  readonly reply: string
  readonly daysAgo: number
}

const SUGGESTIONS: readonly SeedSuggestion[] = [
  { cat: '现场形式', text: '减少轮番上台讲话，改成每人 3 分钟的闪电分享，只讲「我在做什么 / 我需要什么」。40 多岁的人坐着听两小时也累，年轻人感受只会更强。', author: '张靖 08 材料', anonymous: false, votes: 12, status: '已采纳', reply: '下一届按这个方向改流程：致辞压到 15 分钟，闪电分享 8 人 × 3 分钟，已写进流程表。', daysAgo: 1 },
  { cat: '社交链接', text: '名帖上加行业和关键词标签，现场一眼识别同行，不用一个个问「你是做什么的」。', author: '李月', anonymous: false, votes: 9, status: '计划中', reply: '报名表已加行业 + 关键词字段，名帖模板会按行业分色打印。', daysAgo: 1 },
  { cat: '餐饮', text: '等餐时间太长，饿着肚子听分享体验很差。建议餐前置，或者分批上菜，用换桌把等待填满。', author: '', anonymous: true, votes: 6, status: '待处理', reply: '', daysAgo: 1 },
  { cat: '亲子', text: '带小朋友来很好，但小朋友没事做，家长也没法安心交流。建议单独设儿童区，配志愿者陪玩。', author: '王可欣', anonymous: false, votes: 4, status: '已采纳', reply: '下一届设儿童区，按 1 位志愿者看 5 个孩子配人手，另加小朋友登台环节。', daysAgo: 1 },
  { cat: '组织与志愿者', text: '希望能公开志愿者分工和工时，大家才知道自己能接什么。现在「欢迎参与」太笼统了，不知道从哪下手。', author: '', anonymous: true, votes: 3, status: '待处理', reply: '', daysAgo: 1 },
]

const HOUR_MS = 3600_000
const DAY_MS = 86_400_000

/** 时间 O(N+K)，空间 O(N+K) */
export function createSeedSnapshot(now: Date = new Date()): AppSnapshot {
  const base = now.getTime()

  const participants: readonly Participant[] = PEOPLE.map((person, index) => ({
    id: newParticipantId(),
    code: formatRegistrationCode(index + 1),
    name: person.name,
    cohort: person.cohort,
    program: person.program,
    company: person.company,
    city: person.city,
    industry: person.industry,
    keywords: person.keywords,
    needTypes: person.needTypes,
    needText: person.needText,
    contact: person.contact,
    consent: { publishIndustry: true, publishCompany: true, publishContact: false },
    contrib: person.contrib
      ? { types: person.contrib.types, form: NO_CONTRIB_FORM, note: person.contrib.note }
      : EMPTY_CONTRIB,
    kids: person.kids,
    dietary: person.dietary,
    registeredAt: new Date(base - (PEOPLE.length - index) * HOUR_MS).toISOString(),
    checkedInAt: null,
  }))

  const needs: readonly NeedPost[] = participants
    .filter((person) => person.needText.length > 0 && person.needTypes.length > 0)
    .slice(0, 5)
    .map((person) => ({
      id: newNeedId(),
      authorId: person.id,
      authorName: person.name,
      type: person.needTypes[0],
      text: person.needText,
      contact: person.contact,
      createdAt: person.registeredAt,
      helpers: [],
    }))

  const suggestions: readonly Suggestion[] = SUGGESTIONS.map((item) => ({
    id: newSuggestionId(),
    cat: item.cat,
    text: item.text,
    author: item.author,
    anonymous: item.anonymous,
    createdAt: new Date(base - item.daysAgo * DAY_MS).toISOString(),
    votes: item.votes,
    status: item.status,
    reply: item.reply,
    repliedAt: item.reply ? new Date(base - item.daysAgo * DAY_MS + HOUR_MS).toISOString() : null,
  }))

  return {
    version: STORAGE.schemaVersion,
    demo: true,
    participants,
    needs,
    suggestions,
    settings: { ...DEFAULT_EVENT },
  }
}

/** 空快照：清空演示数据后使用 */
export function createEmptySnapshot(settings: AppSnapshot['settings']): AppSnapshot {
  return {
    version: STORAGE.schemaVersion,
    demo: false,
    participants: [],
    needs: [],
    suggestions: [],
    settings,
  }
}

export { isoNow }
