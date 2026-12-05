/**
 * 匹配引擎。
 *
 * 目标：让「有目的」和「没目的」的人都能在 3 秒内判断「这个人值不值得聊」。
 *  - 有目的：商务合作意向、需求 ↔ 贡献的互补
 *  - 没目的：非商务合作、非商业活动的共同兴趣
 *
 * 时间 O(T)，T = 四组兴趣标签总数（≤ 35），远小于人数。
 * 对 N 个人排序 O(N log N)。
 */
import { MATCH_WEIGHTS, NEED_TO_CONTRIB, STARTUP_STAGES, type CompanyStage } from './config'
import type { Participant } from './models'

export type MatchReasonKind = 'bizCollab' | 'bizEvent' | 'socialCollab' | 'socialEvent' | 'canHelp'

export interface MatchReason {
  readonly kind: MatchReasonKind
  /** 共享的标签或能力，展示时再翻译 */
  readonly tag: string
}

export interface MatchResult {
  readonly score: number
  readonly businessScore: number
  readonly socialScore: number
  readonly reasons: readonly string[]
  /** 结构化版本：展示层按语言渲染 */
  readonly reasonDetails: readonly MatchReason[]
}

const overlap = (a: readonly string[], b: readonly string[]): readonly string[] => {
  const setB = new Set(b)
  return a.filter((item) => setB.has(item))
}

const YES = (value: boolean): string => (value ? '是' : '否')

/** 一句话描述一个人的"定位"，用在名片与列表 */
export function personaLabel(person: Participant): string {
  const isStartup = STARTUP_STAGES.includes(person.companyStage)
  if (person.isFounder) return isStartup ? '创始人' : '创始人 / 高管'
  if (person.hasStartupIdea) return '有创业想法'
  return isStartup ? '初创成员' : person.companyStage
}

/**
 * 打分：分数越高越值得先聊。
 * 两侧对称：A 对 B 与 B 对 A 的"互补"可能不同，这里按调用方视角计算。
 */
export function scoreMatch(me: Participant, other: Participant): MatchResult {
  const reasons: string[] = []
  const w = MATCH_WEIGHTS

  const bizCollab = overlap(me.interests.bizCollab, other.interests.bizCollab)
  const bizEvent = overlap(me.interests.bizEvent, other.interests.bizEvent)
  const socialCollab = overlap(me.interests.socialCollab, other.interests.socialCollab)
  const socialEvent = overlap(me.interests.socialEvent, other.interests.socialEvent)

  // 结构化理由：展示层按语言翻译，避免把中文文案写死在算法里
  const reasonDetails: MatchReason[] = []
  for (const tag of bizCollab) {
    reasons.push(`都想做「${tag}」`)
    reasonDetails.push({ kind: 'bizCollab', tag })
  }
  for (const tag of bizEvent) {
    reasons.push(`都想参加「${tag}」`)
    reasonDetails.push({ kind: 'bizEvent', tag })
  }
  for (const tag of socialCollab) {
    reasons.push(`共同关注「${tag}」`)
    reasonDetails.push({ kind: 'socialCollab', tag })
  }
  for (const tag of socialEvent) {
    reasons.push(`都爱「${tag}」`)
    reasonDetails.push({ kind: 'socialEvent', tag })
  }

  // 互补：我要的，正好是 TA 能给的
  const myNeeds = new Set<string>(me.needTypes)
  const otherContrib = new Set<string>(other.contrib.types)
  for (const need of myNeeds) {
    const solvingContrib = NEED_TO_CONTRIB[need]
    if (solvingContrib && otherContrib.has(solvingContrib)) {
      reasons.push(`TA 能提供你正在找的「${solvingContrib}」`)
      reasonDetails.push({ kind: 'canHelp', tag: solvingContrib })
    }
  }

  const businessScore =
    bizCollab.length * w.sharedBizCollab +
    bizEvent.length * w.sharedBizEvent +
    other.contrib.types.filter((c) => [...myNeeds].some((n) => NEED_TO_CONTRIB[n] === c)).length *
      w.complementary +
    (me.industry === other.industry ? w.sameIndustry : 0)

  const socialScore =
    socialCollab.length * w.sharedSocialCollab + socialEvent.length * w.sharedSocialEvent

  const programBonus = me.program && me.program === other.program ? w.sameProgram : 0
  if (programBonus > 0) reasons.push(`同专业：${other.program}`)

  const isInvestor = (stage: CompanyStage) => stage === '投资机构'
  const founderBonus =
    (me.isFounder && isInvestor(other.companyStage)) ||
    (other.isFounder && isInvestor(me.companyStage))
      ? w.founderInvestor
      : 0
  if (founderBonus > 0) reasons.push('创始人与投资人')

  if (me.industry === other.industry && businessScore > 0) reasons.push(`同行业：${other.industry}`)

  return {
    score: Math.round((businessScore + socialScore + programBonus + founderBonus) * 10) / 10,
    businessScore: Math.round(businessScore * 10) / 10,
    socialScore: Math.round(socialScore * 10) / 10,
    reasons,
    reasonDetails,
  }
}

/** 按匹配度排序，O(N log N) */
export function rankByMatch(me: Participant, others: readonly Participant[]): readonly {
  readonly person: Participant
  readonly match: MatchResult
}[] {
  return others
    .filter((person) => person.id !== me.id)
    .map((person) => ({ person, match: scoreMatch(me, person) }))
    .sort((a, b) => b.match.score - a.match.score || a.person.name.localeCompare(b.person.name))
}

export { YES }
