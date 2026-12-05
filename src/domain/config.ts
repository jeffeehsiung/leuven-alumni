/**
 * 单一配置源（Single Source of Truth）。
 *
 * 设计原则：业务代码里不允许出现魔法字符串、魔法数字。
 * 所有枚举、权重、限额、默认值、存储键都在这里集中定义，
 * 改需求时只改这一个文件，其余代码通过类型自动跟随。
 */

/* ---------------- 行业 ---------------- */

export const INDUSTRIES = [
  '半导体/集成电路',
  '生物医药/医疗',
  '金融/投资',
  '制造业/工业',
  '信息技术/软件',
  '人工智能/数据',
  '能源/碳中和',
  '咨询/法律',
  '学术/科研',
  '文化/传媒',
  '教育/培训',
  '其他',
] as const

export type Industry = (typeof INDUSTRIES)[number]

/* ---------------- 需求 ---------------- */

export const NEED_TYPES = [
  '找合作',
  '招人',
  '找工作',
  '找技术伙伴',
  '找投资',
  '找客户',
  '拓展交友圈',
  '其他',
] as const

export type NeedType = (typeof NEED_TYPES)[number]

/* ---------------- 贡献意愿 ---------------- */

export const CONTRIB_TYPES = [
  '行业资源引荐',
  '客户 / 渠道对接',
  '技术咨询',
  '投融资资源',
  '招聘岗位',
  '场地 / 活动支持',
  '媒体曝光',
  '导师 / 经验分享',
  '资金赞助',
] as const

export type ContribType = (typeof CONTRIB_TYPES)[number]

export const CONTRIB_FORMS = [
  '无偿帮忙',
  '介绍费 / 佣金',
  '按项目付费',
  '股权 / 合作分成',
  '视情况再谈',
] as const

export type ContribForm = (typeof CONTRIB_FORMS)[number]

/** 未选择贡献形式时的哨兵值（而不是 null，避免到处做空判断） */
export const NO_CONTRIB_FORM = '' as const

/* ---------------- 建议区 ---------------- */

export const SUGGEST_CATS = [
  '现场形式',
  '社交链接',
  '餐饮',
  '亲子',
  '组织与志愿者',
  '宣传与报名',
  '其他',
] as const

export type SuggestCat = (typeof SUGGEST_CATS)[number]

export const SUGGEST_STATUSES = ['待处理', '计划中', '已采纳', '暂不采纳'] as const

export type SuggestStatus = (typeof SUGGEST_STATUSES)[number]

/** 兼容旧命名 */
export const SUGGEST_STATUS = SUGGEST_STATUSES

/* ---------------- 视觉标签色 ---------------- */

export type Tone = 'blue' | 'green' | 'amber' | 'violet' | 'rose' | 'teal' | 'gray'

export const NEED_COLOR: Record<NeedType, Tone> = {
  找合作: 'blue',
  招人: 'green',
  找工作: 'amber',
  找技术伙伴: 'violet',
  找投资: 'rose',
  找客户: 'teal',
  拓展交友圈: 'green',
  其他: 'gray',
}

export const STATUS_COLOR: Record<SuggestStatus, Tone> = {
  待处理: 'amber',
  计划中: 'blue',
  已采纳: 'green',
  暂不采纳: 'gray',
}

/* ---------------- 表单提示 ---------------- */

export const PROGRAM_HINTS = [
  '材料科学与工程',
  '生物医药',
  '计算机科学',
  '电子工程/微电子',
  '机械工程',
  '能源工程',
  '化学工程',
  '数学/统计',
  '经济学/金融',
  '法学',
  '传媒/传播',
  '教育学',
  '建筑/城市设计',
  '其他',
] as const

export const DIETARY_HINTS = [
  '无特殊要求',
  '素食',
  '清真',
  '不吃海鲜',
  '不吃牛肉',
  '过敏（请注明）',
] as const

export const DEFAULT_DIETARY: string = DIETARY_HINTS[0]

/* ---------------- 输入限额 ---------------- */

export const LIMITS = {
  name: { max: 40 },
  cohort: { pattern: /^(19|20)\d{2}$/ },
  keywords: { max: 5 },
  needText: { max: 300 },
  contribNote: { max: 200 },
  contact: { max: 120 },
  email: { max: 120, pattern: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/ },
  kids: { min: 0, max: 6 },
  tables: { min: 1, max: 30 },
  seats: { min: 2, max: 12 },
  rounds: { min: 1, max: 6 },
  title: { max: 40 },
  ideaNote: { max: 200 },
  suggestion: { max: 600 },
  reply: { max: 600 },
} as const

/* ---------------- 换桌算法 ---------------- */

/**
 * 代价函数权重。数值越大，该约束越"硬"。
 * 调参时只改这里，算法本身不动。
 */
export const SEATING_WEIGHTS = {
  /** 空桌惩罚：鼓励先填满一张桌，而不是摊成每桌两人 */
  occupancy: 0.6,
  /** 同桌同行业惩罚 */
  sameIndustry: 3,
  /** 同桌同公司惩罚（远重于同行业） */
  sameCompany: 8,
  /** 与之前轮次已见过的人重逢惩罚 */
  repeatPair: 6,
  /** 随机抖动，避免每轮完全一样 */
  jitter: 1.5,
} as const

export type SeatingWeights = typeof SEATING_WEIGHTS

/** 洗牌随机种子，固定值保证「同样的输入得到同样的方案」 */
export const SEATING_SEED = 2027

/* ---------------- 编号与存储 ---------------- */

export const REGISTRATION_CODE = {
  prefix: 'L',
  separator: '-',
  pad: 3,
} as const

export const STORAGE = {
  key: 'leuven-alumni-ops-v2',
  schemaVersion: 2,
} as const

/* ---------------- 默认活动 ---------------- */

export const DEFAULT_EVENT = {
  eventName: '鲁汶大学上海校友会 · 年度聚会',
  eventDate: '2027-06-12',
  venue: '上海 · 虹口',
  tables: 6,
  seatsPerTable: 4,
  rounds: 3,
  capacity: 160,
} as const

/* ---------------- 电子名片 ---------------- */

export const COMPANY_STAGES = [
  '大型企业',
  '中小企业',
  '初创公司',
  '自己创业',
  '投资机构',
  '高校 / 科研',
  '政府 / 非营利',
  '自由职业',
  '学生',
] as const

export type CompanyStage = (typeof COMPANY_STAGES)[number]

/** 被视为「新创」的阶段 */
export const STARTUP_STAGES: readonly CompanyStage[] = ['初创公司', '自己创业']

/** 有目的的连接：商务合作方向 */
export const BIZ_COLLAB_TAGS = [
  '技术合作',
  '联合研发',
  '供应链',
  '渠道代理',
  '客户引荐',
  '投资 / 融资',
  '并购',
  '项目外包',
  '出海合作',
  'IP 授权',
] as const

/** 有目的的连接：商业活动 */
export const BIZ_EVENT_TAGS = [
  '行业闭门会',
  '创业路演',
  '技术沙龙',
  '企业参访',
  '招聘专场',
  '投融资对接',
  '产业峰会',
  '培训 / 工作坊',
] as const

/** 没有目的的连接：非商务合作 */
export const SOCIAL_COLLAB_TAGS = [
  '学术交流',
  '公益项目',
  '校友会共建',
  '行业导师',
  '写作 / 出版',
  '开源项目',
  '跨界共创',
] as const

/** 没有目的的连接：非商业活动 */
export const SOCIAL_EVENT_TAGS = [
  '徒步 / 跑步',
  '骑行',
  '球类运动',
  '亲子活动',
  '读书会',
  '桌游',
  '音乐 / 戏剧',
  '美食探店',
  '摄影',
  '旅行',
] as const

/** 兴趣维度定义：一处配置，四处复用（表单、筛选、名片、匹配） */
export const INTEREST_DIMENSIONS = [
  { key: 'bizCollab', label: '有興趣的商務合作', short: '商务合作', tone: 'blue', tags: BIZ_COLLAB_TAGS },
  { key: 'bizEvent', label: '有興趣的商業活動', short: '商业活动', tone: 'violet', tags: BIZ_EVENT_TAGS },
  { key: 'socialCollab', label: '有興趣的非商務合作', short: '非商务合作', tone: 'green', tags: SOCIAL_COLLAB_TAGS },
  { key: 'socialEvent', label: '有興趣的非商業活動', short: '非商业活动', tone: 'amber', tags: SOCIAL_EVENT_TAGS },
] as const

export type InterestKey = (typeof INTEREST_DIMENSIONS)[number]['key']

/** 匹配打分权重 */
export const MATCH_WEIGHTS = {
  sharedBizCollab: 3,
  sharedBizEvent: 1.5,
  sharedSocialCollab: 2,
  sharedSocialEvent: 1,
  /** 你的需求 ↔ 对方能提供的贡献 */
  complementary: 4,
  sameIndustry: 2,
  sameProgram: 1,
  /** 创始人与投资人 */
  founderInvestor: 3,
} as const

/** 需求类型 → 能解决它的贡献类型 */
export const NEED_TO_CONTRIB: Record<string, string> = {
  找合作: '行业资源引荐',
  找技术伙伴: '技术咨询',
  找投资: '投融资资源',
  找客户: '客户 / 渠道对接',
  招人: '招聘岗位',
  找工作: '招聘岗位',
}


/* ---------------- 角色与权限 ---------------- */

export const ROLES = ['president', 'admin', 'it', 'finance', 'member', 'observer', 'lurker'] as const
export type Role = (typeof ROLES)[number]

export const ROLE_LABEL: Record<Role, string> = {
  president: '会长',
  admin: '管理者',
  it: 'IT',
  finance: '财务',
  member: '校友',
  observer: '观察者',
  lurker: '观望中',
}

export const ROLE_DESC: Record<Role, string> = {
  president: '看全局：数据、财务、待确认、回顾与反馈',
  admin: '管报名、活动内容、名单与通知',
  it: '管数据源、同步状态、导出与接口',
  finance: '管赞助与预算、记账',
  member: '报名、看名片、留反馈',
  observer: '只读：看活动与名帖墙，不报名',
  lurker: '只看公开活动，报名需先加入',
}

export type TabId =
  | 'home' | 'events' | 'register' | 'wall' | 'cards'
  | 'needs' | 'stats' | 'feedback' | 'checkin' | 'seating' | 'ledger' | 'admin'

export const LEDGER_CATEGORIES = [
  '餐饮', '场地', '物料', '设计', '摄影', '交通', '礼品', '票务', '赞助', '技术服务', '其他',
] as const

export type LedgerCategory = (typeof LEDGER_CATEGORIES)[number]

export const EVENT_KINDS = ['年度聚会', '行业沙龙', '企业参访', '闭门讨论', '亲子活动', '运动局', '聚餐 / 派对'] as const
export type EventKind = (typeof EVENT_KINDS)[number]

/**
 * 组织者角色：会长 / 管理者 / IT / 财务。
 * 四个人都是无薪志愿者，权限完全一致——区别只在「视角标签」，用于记录谁做了什么，
 * 不作为访问控制。真正的边界是「组织者 / 校友 / 观察者 / 观望者」。
 */
export const ORGANIZER_ROLES = ['president', 'admin', 'it', 'finance'] as const

export const FULL_TABS: readonly TabId[] = [
  'home', 'events', 'register', 'wall', 'cards', 'needs', 'stats',
  'feedback', 'checkin', 'seating', 'ledger', 'admin',
]

const MEMBER_TABS: readonly TabId[] = [
  'home', 'events', 'register', 'wall', 'cards', 'needs', 'stats', 'feedback', 'checkin',
]

export const ROLE_TABS: Record<Role, readonly TabId[]> = {
  president: FULL_TABS,
  admin: FULL_TABS,
  it: FULL_TABS,
  finance: FULL_TABS,
  member: MEMBER_TABS,
  observer: ['home', 'events', 'wall', 'stats'],
  lurker: ['home', 'events', 'stats'],
}

export function isOrganizer(role: Role): boolean {
  return (ORGANIZER_ROLES as readonly string[]).includes(role)
}

/* ---------------- 报名状态 ---------------- */

export const PARTICIPANT_STATUSES = ['pending', 'confirmed', 'rejected', 'waitlisted'] as const
export type ParticipantStatus = (typeof PARTICIPANT_STATUSES)[number]

export const STATUS_LABEL: Record<ParticipantStatus, string> = {
  pending: '待确认',
  confirmed: '已确认',
  rejected: '未通过',
  waitlisted: '候补',
}

/* ---------------- 赞助：N 档金额 + 自动权益 ---------------- */

/**
 * 为什么给 20 个金额而不是 3 个套餐：
 * 3 档会让人二选一——要么掏 1.5 万，要么不掏。50 元起、间隔渐密的金额梯度，
 * 让「想支持一下」的人也能体面地参与，而不是被 5000 挡在门外。
 */
export const SPONSOR_AMOUNTS = [
  50, 100, 150, 200, 300, 500, 700, 1000, 3000, 5000,
  7000, 10000, 13000, 15000, 17000, 20000, 23000, 25000, 27000, 30000,
] as const

export interface SponsorBand {
  readonly min: number
  readonly name: string
  readonly perks: readonly string[]
}

/** 权益按金额区间自动映射，金额档位可以随意增删而不必重写文案 */
export const SPONSOR_BANDS: readonly SponsorBand[] = [
  { min: 1, name: '同行者', perks: ['名字上墙', '活动后公开致谢'] },
  { min: 300, name: '支持者', perks: ['名字上墙', '公众号推文致谢'] },
  { min: 1000, name: '伙伴', perks: ['名字上墙', '公众号致谢', '伴手礼入袋'] },
  { min: 5000, name: '联合', perks: ['Logo 上墙', '伴手礼入袋', '现场展位', '3 分钟闪电分享'] },
  { min: 15000, name: '首席', perks: ['主视觉 Logo', '现场展位', '圆桌嘉宾席位', '会后对接 15 人'] },
  { min: 30000, name: '冠名', perks: ['主视觉冠名', '圆桌嘉宾席位', '全年活动联合署名', '会后对接不限'] },
]

/** 时间 O(B)，B = 档位数（≤6） */
export function sponsorBand(amount: number): SponsorBand {
  let matched = SPONSOR_BANDS[0]
  for (const band of SPONSOR_BANDS) {
    if (amount >= band.min) matched = band
  }
  return matched
}

/* ---------------- 赞助跟进状态 ---------------- */

export const SPONSOR_STATUSES = ['new', 'contacted', 'confirmed', 'paid'] as const
export type SponsorStatus = (typeof SPONSOR_STATUSES)[number]

export const SPONSOR_STATUS_LABEL: Record<SponsorStatus, string> = {
  new: '待联系',
  contacted: '已联系',
  confirmed: '已确认',
  paid: '已打款',
}

export const SPONSOR_STATUS_TONE: Record<SponsorStatus, string> = {
  new: 'amber',
  contacted: 'blue',
  confirmed: 'violet',
  paid: 'green',
}

/* ---------------- 问卷分值 ---------------- */

export const SCORE_LABELS = ['完全没达到', '比较弱', '一般', '基本达到', '完全达到'] as const
export const DEAL_OPTIONS = [
  { value: 'yes', label: '有，已经聊成了' },
  { value: 'maybe', label: '有苗头，还在跟进' },
  { value: 'no', label: '暂时没有' },
] as const
