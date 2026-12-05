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
  kids: { min: 0, max: 6 },
  tables: { min: 1, max: 30 },
  seats: { min: 2, max: 12 },
  rounds: { min: 1, max: 6 },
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
} as const
