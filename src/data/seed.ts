/**
 * 演示数据（fixtures）。
 * 注意：这里只是"演示数据"，不含任何真实个人信息，可以直接清空。
 */
import { DEFAULT_EVENT, NO_CONTRIB_FORM, STORAGE, type CompanyStage, type ContribType } from '../domain/config'
import { formatRegistrationCode, isoNow, newNeedId, newParticipantId, newSuggestionId } from '../domain/ids'
import type {
  AppSnapshot, Contribution, EventItem, Interests, NeedPost, Participant, Suggestion,
} from '../domain/models'

interface SeedPerson {
  readonly name: string
  readonly cohort: string
  readonly program: string
  readonly title: string
  readonly company: string
  readonly companyStage: CompanyStage
  readonly isFounder?: boolean
  readonly hasStartupIdea?: boolean
  readonly startupIdeaNote?: string
  readonly city: string
  readonly industry: Participant['industry']
  readonly keywords: readonly string[]
  readonly interests: Partial<Interests>
  readonly needTypes: Participant['needTypes']
  readonly needText: string
  readonly contact: string
  readonly email?: string
  readonly kids: number
  readonly dietary: string
  readonly contrib?: { readonly types: readonly ContribType[]; readonly note: string }
}

const EMPTY_CONTRIB: Contribution = { types: [], form: NO_CONTRIB_FORM, note: '' }

const PEOPLE: readonly SeedPerson[] = [
  { name: '陈思远', cohort: '2012', program: '材料科学与工程', title: '先进封装研发工程师', company: '中芯国际', companyStage: '大型企业', city: '上海', industry: '半导体/集成电路', keywords: ['光刻胶', '薄膜工艺'], interests: { bizCollab: ['技术合作', '联合研发'], bizEvent: ['技术沙龙'], socialCollab: ['学术交流'], socialEvent: ['徒步 / 跑步', '摄影'] }, needTypes: ['找技术伙伴'], needText: '在找做先进封装材料的高校课题组，想联合申报项目。', contact: 'chen_sy_demo', kids: 0, dietary: '', contrib: { types: ['行业资源引荐', '技术咨询'], note: '可以帮忙对接中芯的封装材料验证线，前提是技术指标对得上。' } },
  { name: '林雨桐', cohort: '2015', program: '生物医药', title: '临床前项目负责人', company: '药明康德', companyStage: '大型企业', city: '苏州', industry: '生物医药/医疗', keywords: ['临床前', 'CRO'], interests: { bizCollab: ['客户引荐', '项目外包'], bizEvent: ['行业闭门会'], socialCollab: ['行业导师'], socialEvent: ['亲子活动', '美食探店'] }, needTypes: ['找合作'], needText: '希望对接做 ADC 药物偶联的早期团队。', contact: 'lin_yt_demo', kids: 1, dietary: '素食', contrib: { types: ['客户 / 渠道对接'], note: '可以开放临床前 CRO 的绿色通道，按项目报价。' } },
  { name: '周子航', cohort: '2010', program: '经济学/金融', title: '投资经理', company: '中金公司', companyStage: '投资机构', city: '上海', industry: '金融/投资', keywords: ['并购', '二级市场'], interests: { bizCollab: ['投资 / 融资', '并购'], bizEvent: ['投融资对接', '创业路演'], socialCollab: ['行业导师'], socialEvent: ['球类运动'] }, needTypes: ['找投资'], needText: '在看半导体设备赛道的成长期项目。', contact: 'zhou_zh_demo', kids: 2, dietary: '' },
  { name: '王可欣', cohort: '2018', program: '计算机科学', title: '高级算法工程师', company: '字节跳动', companyStage: '大型企业', hasStartupIdea: true, startupIdeaNote: '在做面向中小企业的 AI 客服 agent，想找懂销售的同学合伙', city: '上海', industry: '人工智能/数据', keywords: ['推荐系统', 'LLM 应用'], interests: { bizCollab: ['技术合作', 'IP 授权'], bizEvent: ['创业路演'], socialCollab: ['开源项目'], socialEvent: ['桌游', '音乐 / 戏剧'] }, needTypes: ['招人'], needText: '团队在招多模态算法工程师，欢迎校友内推。', contact: 'wang_kx_demo', kids: 0, dietary: '', contrib: { types: ['招聘岗位'], note: '内推不看简历池，校友直接进面。' } },
  { name: '赵一鸣', cohort: '2008', program: '机械工程', title: '供应链总监', company: '上汽集团', companyStage: '大型企业', city: '上海', industry: '制造业/工业', keywords: ['新能源', '供应链'], interests: { bizCollab: ['供应链', '渠道代理'], bizEvent: ['企业参访'], socialCollab: ['校友会共建'], socialEvent: ['骑行'] }, needTypes: ['找合作'], needText: '在找汽车电子领域的二级供应商。', contact: 'zhao_ym_demo', kids: 1, dietary: '不吃海鲜' },
  { name: '孙梦琪', cohort: '2016', program: '能源工程', title: '储能系统工程师', company: '宁德时代', companyStage: '大型企业', hasStartupIdea: true, startupIdeaNote: '想做工商业储能 EMS 的轻量产品，正在验证需求', city: '宁德', industry: '能源/碳中和', keywords: ['储能', '电池管理'], interests: { bizCollab: ['技术合作', '联合研发'], bizEvent: ['技术沙龙'], socialCollab: [], socialEvent: ['徒步 / 跑步'] }, needTypes: ['找技术伙伴'], needText: '储能 BMS 方向，希望找算法背景的校友合作。', contact: 'sun_mq_demo', kids: 0, dietary: '', contrib: { types: ['技术咨询', '行业资源引荐'], note: '如果方向契合，可以谈联合开发与分成。' } },
  { name: '李明轩', cohort: '2013', program: '法学', title: '合伙人', company: '君合律师事务所', companyStage: '中小企业', city: '上海', industry: '咨询/法律', keywords: ['跨境合规', 'GDPR'], interests: { bizCollab: ['出海合作', '客户引荐'], bizEvent: ['培训 / 工作坊'], socialCollab: ['行业导师', '写作 / 出版'], socialEvent: ['读书会'] }, needTypes: ['找客户'], needText: '为中资企业出海提供数据合规服务。', contact: 'li_mx_demo', kids: 0, dietary: '', contrib: { types: ['技术咨询'], note: '校友首次咨询免费 30 分钟。' } },
  { name: '何雨萱', cohort: '2019', program: '传媒/传播', title: '品牌市场经理', company: '小红书', companyStage: '大型企业', city: '上海', industry: '文化/传媒', keywords: ['内容运营', '品牌'], interests: { bizCollab: ['渠道代理'], bizEvent: ['产业峰会'], socialCollab: [], socialEvent: ['摄影', '美食探店', '音乐 / 戏剧'] }, needTypes: ['找工作'], needText: '在看品牌市场方向的机会，消费品行业优先。', contact: 'he_yx_demo', kids: 0, dietary: '' },
  { name: '郑凯文', cohort: '2011', program: '电子工程/微电子', title: '光刻设备技术专家', company: 'ASML', companyStage: '大型企业', city: '上海', industry: '半导体/集成电路', keywords: ['光刻', '设备'], interests: { bizCollab: ['联合研发', '技术合作'], bizEvent: ['技术沙龙', '企业参访'], socialCollab: ['学术交流'], socialEvent: ['旅行'] }, needTypes: ['找合作'], needText: '关注国内光刻配套产业链，愿意做技术顾问。', contact: 'zheng_kw_demo', kids: 2, dietary: '' },
  { name: '吴静怡', cohort: '2017', program: '教育学', title: '副教授', company: '华东师范大学', companyStage: '高校 / 科研', city: '上海', industry: '教育/培训', keywords: ['国际教育', '课程设计'], interests: { bizCollab: ['联合研发'], bizEvent: ['培训 / 工作坊'], socialCollab: ['学术交流', '公益项目'], socialEvent: ['亲子活动', '读书会'] }, needTypes: [], needText: '', contact: 'wu_jy_demo', kids: 1, dietary: '素食' },
  { name: '冯浩然', cohort: '2009', program: '化学工程', title: '研发经理', company: '巴斯夫', companyStage: '大型企业', city: '上海', industry: '制造业/工业', keywords: ['材料', '化工'], interests: { bizCollab: ['供应链', '联合研发'], bizEvent: ['企业参访'], socialCollab: ['行业导师'], socialEvent: ['球类运动'] }, needTypes: ['招人'], needText: '招高分子材料方向的研发工程师。', contact: 'feng_hr_demo', kids: 0, dietary: '', contrib: { types: ['招聘岗位', '行业资源引荐'], note: '可以带校友参观巴斯夫上海创新园。' } },
  { name: '许清越', cohort: '2020', program: '数学/统计', title: '创始人 / CEO', company: '清越智能', companyStage: '自己创业', isFounder: true, hasStartupIdea: true, startupIdeaNote: '跨境支付风控 SaaS，正在找天使轮', city: '杭州', industry: '人工智能/数据', keywords: ['风控', '数据治理'], interests: { bizCollab: ['投资 / 融资', '技术合作'], bizEvent: ['创业路演', '投融资对接'], socialCollab: ['开源项目'], socialEvent: ['桌游'] }, needTypes: ['找投资'], needText: '在做跨境支付风控 SaaS，想认识银行侧校友和天使投资人。', contact: 'xu_qy_demo', kids: 0, dietary: '', contrib: { types: ['技术咨询', '行业资源引荐'], note: '可以分享出海合规与风控建模的踩坑经验。' } },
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

export const EVENTS: readonly EventItem[] = [
  {
    // 来自真实海报的测试数据：正好用来验证「智能导入」的识别效果
    id: 'ev-belgian-christmas',
    slug: 'belgian-christmas',
    title: 'Belgian Christmas',
    titleEn: 'Belgian Christmas',
    venueEn: "Shanghai · Jing'an, Plaza 66 W104B",
    summaryEn:
      'A dinner to bring together all Belgians (and Belgium lovers) for Christmas. Gift sharing, drinks sponsored by Benelux Chamber, DAWO and AWEX.',
    date: '2026-12-10',
    venue: '上海 · 静安 · 恒隆广场 W104B',
    status: 'upcoming',
    summary:
      '圣诞聚餐 · 交换礼物（≤100 RMB）· 餐前酒与 Giraff 由 Benelux Chamber、DAWO、AWEX 赞助 · 套餐 268 RMB',
    capacity: 60,
    recap: null,
    kind: '聚餐',
    hostName: 'Benelux Chamber',
    hostContact: 'events@beneluxchamber.cn',
    posterStyle: 'festive',
    theme: 'Christmas dinner',
    greeting: 'Let us unite all Belgians — and Belgium lovers — for Christmas',
    checkInTime: '19:00',
    startTime: '19:30',
    endTime: '22:00',
    dressCode: 'Business casual',
    notes: 'Gift sharing: max 100 RMB. Play the game, bring a gift.',
  },
  {
    id: 'ev-kuleuven-2026-winter',
    slug: 'kuleuven-2026-winter',
    title: 'KU Leuven 华东校友会 · 年度聚会（领事馆场）',
    titleEn: 'KU Leuven Alumni Chapter East China · Annual Gathering',
    venueEn: 'Shanghai · Changning, Consulate General of the Kingdom of Belgium, Wuyi Road 127',
    summaryEn:
      'Invitation · 4 December 2026, 18:30–21:30 · Check-in with ID · Opening 19:00 · Closing 21:30',
    date: '2026-12-04',
    venue: '上海 · 长宁 · 比利时王国驻上海总领事馆（武夷路 127 号）',
    status: 'past',
    summary: '领事馆年度聚会 · 凭身份证签到 · 19:00 开场 · 21:30 结束 · 着装 business casual',
    capacity: 120,
    kind: '年度聚会',
    hostName: '校友会理事会',
    hostContact: 'president@kuleuven.sh',
    posterStyle: 'kuleuven',
    theme: '',
    greeting: 'Welcome to join our annual gathering!',
    checkInTime: '18:30',
    startTime: '19:00',
    endTime: '21:30',
    dressCode: 'Business casual',
    notes: 'Check-in with ID (Consulate General visit)',
    recap: {
      text: '领事馆场次，凭身份证入内。两个百度网盘链接分别存放当晚抓拍与合影，提取码见下方。',
      netdiskUrl: 'https://pan.baidu.com/s/1Pv0Ww00MXzEJWarGHXYXYw?pwd=jyp8',
      netdiskCode: 'jyp8',
      photoCount: 0,
      highlights: ['领事馆场地', '两批照片', '凭身份证签到'],
      links: [
        { url: 'https://pan.baidu.com/s/1Pv0Ww00MXzEJWarGHXYXYw?pwd=jyp8', code: 'jyp8' },
        { url: 'https://pan.baidu.com/s/1oIeQdYsgPY3OHH1LvnkW_g?pwd=emt7', code: 'emt7' },
      ],
    },
  },
  {
    id: 'ev-2027',
    slug: '2027-shanghai',
    title: '2027 年度聚会',
    titleEn: '2027 Annual Gathering',
    venueEn: 'Shanghai · Hongkou',
    summaryEn: 'Lightning talks (8 × 3 min) · Industry roundtables · Three seating rounds · Kids area in parallel. 160 seats, first come first served.',
    date: '2027-06-12',
    venue: '上海 · 虹口',
    status: 'upcoming',
    summary: '闪电分享 8 人 × 3 分钟 · 行业圆桌 · 三轮换桌 · 儿童区并行。名额 160 人，报满即止。',
    capacity: 160,
    recap: null,
    kind: '年度聚会',
    hostName: '校友会理事会',
    hostContact: 'president@kuleuven.sh',
  posterStyle: '',

  theme: '',

  greeting: '',

  checkInTime: '',

  startTime: '',

  endTime: '',

  dressCode: '',

  notes: '',
  },
  {
    id: 'ev-2026',
    slug: '2026-shanghai',
    title: '2026 年度聚会',
    titleEn: '2026 Annual Gathering',
    venueEn: 'Shanghai · Hongkou, Park Coffee',
    summaryEn: 'First try at lightning talks and a needs wall: 118 attendees, six collaborations started afterwards.',
    date: '2026-06-13',
    venue: '上海 · 虹口 朴咖啡',
    status: 'past',
    summary: '第一次尝试闪电分享与需求墙，到场 118 人，会后促成 6 组对接。',
    capacity: 120,
    kind: '年度聚会',
    hostName: '校友会理事会',
    hostContact: 'president@kuleuven.sh',
    posterStyle: '',

    theme: '',

    greeting: '',

    checkInTime: '',

    startTime: '',

    endTime: '',

    dressCode: '',

    notes: '',
    recap: {
      text: '今年第一次把轮番演讲砍成 8 段 3 分钟闪电分享，台下反馈明显更活跃。需求墙收到 41 张便利贴，其中 23 条在现场被接走。会后 3 个月，有 6 组校友建立了实质合作（半导体设备 2 组、生物医药 3 组、出海合规 1 组）。',
      netdiskUrl: 'https://pan.baidu.com/s/1kul2026demo',
      netdiskCode: 'kul26',
      photoCount: 214,
      highlights: ['118 人到场', '41 张需求便利贴', '6 组后续合作', '首次设儿童区'],
    },
  },
  {
    id: 'ev-2025',
    slug: '2025-shanghai',
    title: '2025 年度聚会 · 半导体 × 生物医药',
    titleEn: '2025 Annual Gathering · Semiconductors × Biotech',
    venueEn: 'Shanghai · Xuhui',
    summaryEn: 'First industry-based table split: three tables each for semiconductors and biotech; two industry groups formed afterwards.',
    date: '2025-06-14',
    venue: '上海 · 徐汇',
    status: 'past',
    summary: '第一次做行业分桌，半导体与生物医药各 3 桌，会后组建了两个行业小群。',
    capacity: 96,
    kind: '年度聚会',
    hostName: '校友会理事会',
    hostContact: 'president@kuleuven.sh',
    posterStyle: '',

    theme: '',

    greeting: '',

    checkInTime: '',

    startTime: '',

    endTime: '',

    dressCode: '',

    notes: '',
    recap: {
      text: '首次尝试按行业分桌，半导体与生物医药各 3 桌。会后两个行业小群保留至今，每月一次线上分享。这次也暴露了问题：签到排队超过 20 分钟，第二年改成了预生成名帖。',
      netdiskUrl: 'https://pan.baidu.com/s/1kul2025demo',
      netdiskCode: 'kul25',
      photoCount: 156,
      highlights: ['96 人到场', '首次行业分桌', '两个行业群延续至今'],
    },
  },
]

export const PROPOSED_EVENT: EventItem = {
  id: 'ev-2027-salon-01',
  slug: '2027-salon-semiconductor',
  title: '半导体设备闭门沙龙（校友发起）',
  titleEn: 'Closed-door semiconductor equipment salon (alumni-hosted)',
  venueEn: 'Shanghai · Zhangjiang',
  summaryEn: '12 people on domestic equipment validation and ramp-up. Venue arranged by the host; the association handles promotion and sign-up.',
  date: '2027-03-21',
  venue: '上海 · 张江',
  status: 'proposed',
  summary: '12 人闭门聊国产设备验证与量产爬坡，发起人郑凯文（ASML）。场地由发起人自己找，校友会只做宣传与报名。',
  capacity: 12,
  recap: null,
  kind: '行业沙龙',
  hostName: '郑凯文 11 级',
  hostContact: 'zheng_kw_demo',
posterStyle: '',

theme: '',

greeting: '',

checkInTime: '',

startTime: '',

endTime: '',

dressCode: '',

notes: '',
}

const HOUR_MS = 3600_000
const DAY_MS = 86_400_000

const normalizeInterests = (partial: Partial<Interests>): Interests => ({
  bizCollab: partial.bizCollab ?? [],
  bizEvent: partial.bizEvent ?? [],
  socialCollab: partial.socialCollab ?? [],
  socialEvent: partial.socialEvent ?? [],
})

/** 时间 O(N+K)，空间 O(N+K) */
export function createSeedSnapshot(now: Date = new Date()): AppSnapshot {
  const base = now.getTime()

  const participants: readonly Participant[] = PEOPLE.map((person, index) => ({
    id: newParticipantId(),
    personId: '',
    wechat: '',
    code: formatRegistrationCode(index + 1),
    name: person.name,
    cohort: person.cohort,
    program: person.program,
    title: person.title,
    company: person.company,
    companyStage: person.companyStage,
    isFounder: person.isFounder === true,
    hasStartupIdea: person.hasStartupIdea === true,
    startupIdeaNote: person.startupIdeaNote ?? '',
    city: person.city,
    industry: person.industry,
    keywords: person.keywords,
    interests: normalizeInterests(person.interests),
    needTypes: person.needTypes,
    needText: person.needText,
    contact: person.contact,
    email: person.email ?? `demo${index + 1}@kuleuven-alumni.org`,
    consent: { publishIndustry: true, publishCompany: true, publishContact: false },
    contrib: person.contrib
      ? { types: person.contrib.types, form: NO_CONTRIB_FORM, note: person.contrib.note }
      : EMPTY_CONTRIB,
    kids: person.kids,
    dietary: person.dietary,
    registeredAt: new Date(base - (PEOPLE.length - index) * HOUR_MS).toISOString(),
    checkedInAt: null,
    status: 'confirmed',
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
    people: [],
    participants,
    needs,
    suggestions,
    settings: { ...DEFAULT_EVENT },
    rev: 0,
    events: [...EVENTS, PROPOSED_EVENT],
    feedback: [],
    sponsors: [],
    notifications: [],
    ledger: [],
  }
}

/** 空快照：清空演示数据后使用 */
export function createEmptySnapshot(settings: AppSnapshot['settings']): AppSnapshot {
  return {
    version: STORAGE.schemaVersion,
    demo: false,
    people: [],
    participants: [],
    needs: [],
    suggestions: [],
    settings,
    rev: 0,
    events: [...EVENTS, PROPOSED_EVENT],
    feedback: [],
    sponsors: [],
    notifications: [],
    ledger: [],
  }
}

export { isoNow }
