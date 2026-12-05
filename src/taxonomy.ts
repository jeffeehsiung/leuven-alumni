import type { NeedType } from './types'

export const INDUSTRIES: string[] = [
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
]

export const NEED_TYPES: NeedType[] = [
  '找合作',
  '招人',
  '找工作',
  '找技术伙伴',
  '找投资',
  '找客户',
  '其他',
]

export const NEED_COLOR: Record<string, string> = {
  找合作: 'blue',
  招人: 'green',
  找工作: 'amber',
  找技术伙伴: 'violet',
  找投资: 'rose',
  找客户: 'teal',
  其他: 'gray',
}

export const PROGRAM_HINTS: string[] = [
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
]

export const DIETARY_HINTS: string[] = [
  '无特殊要求',
  '素食',
  '清真',
  '不吃海鲜',
  '不吃牛肉',
  '过敏（请注明）',
]
