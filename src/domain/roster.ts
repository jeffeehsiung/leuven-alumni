/**
 * 微信群备注 → 校友名单。
 *
 * 现实里最常见的格式：
 *   张伟 2012 半导体 华虹
 *   张伟-2012-半导体
 *   张伟（2012级，生物医药）
 *   12级 张伟 微电子
 *   李雷 | 鲁汶12 | 硬科技 | 某资本
 *
 * 目标是「解析出能用的初稿」，不是 100% 正确——解析完一定要人工过一眼。
 */
import { INDUSTRIES } from './config'

export interface RosterEntry {
  readonly name: string
  readonly cohort: string
  readonly wechat: string
  readonly industry: string
  readonly company: string
  readonly raw: string
}

/** 微信号：显式标注优先，其次像 ID 的裸词 */
const WECHAT_LABELED = /^(?:wx|vx|wechat|微信|威信)\s*[:：]?\s*([A-Za-z][A-Za-z0-9_-]{4,19})$/i
const WECHAT_BARE = /^[A-Za-z][A-Za-z0-9_-]{5,19}$/

/** 行业关键词 → 正式行业名。命中越具体的越靠前。 */
const INDUSTRY_HINTS: ReadonlyArray<readonly [RegExp, string]> = [
  [/半导体|集成电路|芯片|IC|微电子/i, '半导体/集成电路'],
  [/生物|医药|医疗|制药|器械|临床/i, '生物医药/医疗'],
  [/金融|投资|基金|券商|银行|私募|VC|PE/i, '金融/投资'],
  [/制造|工业|汽车|机械|供应链|工厂/i, '制造业/工业'],
  [/软件|信息|IT|互联网|SaaS|云计算/i, '信息技术/软件'],
  [/人工智能|AI|算法|数据|大模型|多模[态態]|multimodal/i, '人工智能/数据'],
  [/能源|碳中和|光伏|储能|电力/i, '能源/碳中和'],
  [/咨询|法律|律师|会计|审计/i, '咨询/法律'],
  [/教育|培训|高校|学校/i, '教育/培训'],
  [/文化|传媒|媒体|广告|设计/i, '文化/传媒'],
  [/地产|建筑|物业|工程/i, '地产/建筑'],
  [/消费|零售|电商|食品|餐饮/i, '消费/零售'],
]

const PROGRAM_HINTS: ReadonlyArray<readonly [RegExp, string]> = [
  [/EE|电子|电气/i, '电子工程'],
  [/CS|计算机|软件工程/i, '计算机科学'],
  [/ME|机械/i, '机械工程'],
  [/生物|BME/i, '生物医学工程'],
  [/商|管理|MBA|经济/i, '商业与经济'],
]

const SEPARATORS = /[-–—|｜、,，\t\s]+/
const CJK_NAME = /^[\u4e00-\u9fa5·]{2,4}$/
/** 英文名/拼音名：Jeffee、Li Lei、O'Brien */
const LATIN_NAME = /^[A-Za-z][A-Za-z'.-]{1,19}$/
/** 这几个不是名字，是常见缩写 */
const LATIN_STOP = /^(ai|cs|it|vc|pe|ee|me|mba|ceo|cto)$/i

/** 像微信号的裸词：够长，或带数字/下划线 */
const looksLikeWechat = (token: string): boolean =>
  WECHAT_BARE.test(token) && (token.length >= 8 || /[\d_.-]/.test(token))

/** 从一行里抽出年份：2012 / 12级 / 2012届 */
function extractCohort(segments: string[]): { cohort: string; rest: string[] } {
  const rest: string[] = []
  let cohort = ''
  for (const segment of segments) {
    if (cohort) {
      rest.push(segment)
      continue
    }
    const full = segment.match(/(19|20)\d{2}/)
    const short = segment.match(/^(\d{2})\s*[级届]/)
    const withDegree = segment.match(/(\d{2,4})\s*[级届]/)
    if (full) {
      cohort = full[0]
    } else if (withDegree) {
      const digits = withDegree[1]
      cohort = digits.length === 2 ? `20${digits}` : digits
    } else if (short) {
      cohort = `20${short[1]}`
    } else {
      rest.push(segment)
      continue
    }
    // 同一段里可能还有别的信息（"2012级 半导体"）
    const leftover = segment
      .replace(/(19|20)\d{2}\s*[级届]?/, '')
      .replace(/^\d{2}\s*[级届]/, '')
      .trim()
    if (leftover) rest.push(leftover)
  }
  return { cohort, rest }
}

function matchIndustry(text: string): string {
  for (const [pattern, industry] of INDUSTRY_HINTS) {
    if (pattern.test(text)) return industry
  }
  return INDUSTRIES[0]
}

function matchProgram(text: string): string {
  for (const [pattern, program] of PROGRAM_HINTS) {
    if (pattern.test(text)) return program
  }
  return ''
}

/** 时间 O(行数 × 行长)，空间 O(行数) */
export function parseRoster(text: string): RosterEntry[] {
  const lines = text
    .replace(/\r/g, '')
    // 括号当分隔符：「王芳（2018级，人工智能）」
    .replace(/[（）()【】\[\]]/g, ' ')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

  const entries: RosterEntry[] = []
  for (const line of lines) {
    const segments = line.split(SEPARATORS).map((s) => s.trim()).filter(Boolean)
    const { cohort, rest } = extractCohort(segments)
    if (rest.length === 0) continue

    // 「半导体」这种词也满足 2-4 个汉字，得排掉，否则会被当成姓名
    const looksLikeRole = (segment: string): boolean =>
      (INDUSTRIES as readonly string[]).includes(segment) ||
      INDUSTRY_HINTS.some(([pattern]) => pattern.test(segment)) ||
      /(公司|集团|资本|基金|银行|大学|事务所|实验室)/.test(segment)

    // 1) 先认微信号：标注形式优先，否则取「够长 / 带数字」的裸词（取靠后的）
    let wechat = ''
    let wechatSegment = ''
    for (const segment of rest) {
      const labeled = segment.match(WECHAT_LABELED)
      if (labeled) {
        wechat = labeled[1]
        wechatSegment = segment
        break
      }
    }
    if (!wechat) {
      const candidates = rest.filter((segment) => looksLikeWechat(segment))
      const bare = candidates[candidates.length - 1]
      if (bare) {
        wechat = bare
        wechatSegment = bare
      }
    }

    // 2) 再认姓名：中文 2-4 字，或英文/拼音（排除 AI/CS 这类缩写）
    const name = rest.find(
      (segment) =>
        segment !== wechatSegment &&
        !looksLikeRole(segment) &&
        (CJK_NAME.test(segment) || (LATIN_NAME.test(segment) && !LATIN_STOP.test(segment))),
    )
    if (!name) continue

    const others = rest.filter((segment) => segment !== name && segment !== wechatSegment)
    const joined = others.join(' ')
    // 公司名：优先带「公司/资本/科技」这类后缀的，否则取最后一个不像行业词的
    const companyCandidates = others.filter((segment) => !looksLikeRole(segment))
    const company =
      others.find((segment) => /(公司|集团|资本|基金|科技|银行|大学|事务所|实验室)/.test(segment)) ??
      companyCandidates[companyCandidates.length - 1] ??
      ''

    entries.push({
      name,
      cohort,
      wechat,
      industry: matchIndustry(joined || line),
      company,
      raw: line,
    })
  }

  // 同名同届去重
  const seen = new Set<string>()
  return entries.filter((entry) => {
    const key = `${entry.name}@${entry.cohort}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export function rosterToProgram(text: string): string {
  return matchProgram(text)
}
