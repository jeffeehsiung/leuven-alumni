/**
 * 领域校验：把关卡放在领域层，而不是散落在各个表单里。
 * 返回 Result，调用方必须处理失败分支。
 */
import { COMPANY_STAGES, INDUSTRIES, LIMITS, type CompanyStage, type Industry } from './config'
import type { RegisterInput } from './models'
import { canonicalTag, canonicalTags } from './canonical'
import { fail, ok, type Result } from './result'

export interface ValidationIssue {
  readonly field: string
  readonly message: string
}

/** 校验通过后的窄化类型：industry / companyStage 一定是合法枚举，keywords 已切分 */
export type ValidRegistration = Omit<RegisterInput, 'industry' | 'keywords'> & {
  readonly industry: Industry
  readonly keywords: readonly string[]
}

const isIndustry = (value: string): value is Industry =>
  (INDUSTRIES as readonly string[]).includes(value)

const isCompanyStage = (value: string): value is CompanyStage =>
  (COMPANY_STAGES as readonly string[]).includes(value)

const splitKeywords = (raw: string): readonly string[] =>
  raw
    .split(/[,，、\s]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, LIMITS.keywords.max)

/** 时间 O(k + t)，空间 O(k + t)，t = 兴趣标签总数 */
/** 中英文输入收敛到同一份存储值 */
function normalizeInput(input: RegisterInput): RegisterInput {
  return {
    ...input,
    industry: canonicalTag(input.industry),
    needTypes: canonicalTags(input.needTypes) as RegisterInput['needTypes'],
    interests: {
      bizCollab: canonicalTags(input.interests.bizCollab),
      bizEvent: canonicalTags(input.interests.bizEvent),
      socialCollab: canonicalTags(input.interests.socialCollab),
      socialEvent: canonicalTags(input.interests.socialEvent),
    },
    contrib: { ...input.contrib, types: canonicalTags(input.contrib.types) as RegisterInput['contrib']['types'] },
    companyStage: (canonicalTag(input.companyStage) || '大型企业') as RegisterInput['companyStage'],
  }
}

export function validateRegistration(
  input: RegisterInput,
): Result<ValidRegistration, readonly ValidationIssue[]> {
  const issues: ValidationIssue[] = []
  input = normalizeInput(input)

  const name = input.name.trim()
  if (!name) issues.push({ field: 'name', message: '请填写姓名' })
  else if (name.length > LIMITS.name.max) {
    issues.push({ field: 'name', message: `姓名不能超过 ${LIMITS.name.max} 个字` })
  }

  // 届别：容忍「08」「2012级」「2012 级」这类写法，统一成 4 位年份
  const rawCohort = input.cohort.trim()
  const digits = rawCohort.replace(/\D/g, '')
  const cohort = digits.length === 2 ? '20' + digits : digits
  if (!rawCohort) issues.push({ field: 'cohort', message: '请填写届别，例如 2015' })
  else if (!LIMITS.cohort.pattern.test(cohort)) {
    issues.push({ field: 'cohort', message: '届别应为 4 位年份，例如 2015（也可以写 08、2015 级）' })
  } else if (Number(cohort) < 1950 || Number(cohort) > 2100) {
    issues.push({ field: 'cohort', message: '届别应在 1950–2100 之间' })
  }

  if (!input.industry) issues.push({ field: 'industry', message: '请选择行业' })
  else if (!isIndustry(input.industry)) {
    issues.push({ field: 'industry', message: '行业不在可选范围内' })
  }

  if (!isCompanyStage(input.companyStage)) {
    issues.push({ field: 'companyStage', message: '请选择公司阶段' })
  }

  if (input.title.length > LIMITS.title.max) {
    issues.push({ field: 'title', message: `职位不能超过 ${LIMITS.title.max} 字` })
  }

  if (input.startupIdeaNote.length > LIMITS.ideaNote.max) {
    issues.push({ field: 'ideaNote', message: `创业想法不能超过 ${LIMITS.ideaNote.max} 字` })
  }

  if (input.needText.length > LIMITS.needText.max) {
    issues.push({ field: 'needText', message: `需求描述不能超过 ${LIMITS.needText.max} 字` })
  }

  if (input.contrib.note.length > LIMITS.contribNote.max) {
    issues.push({ field: 'contribNote', message: `贡献说明不能超过 ${LIMITS.contribNote.max} 字` })
  }

  const email = input.email.trim()
  if (!email) issues.push({ field: 'email', message: '请填写邮箱，报名确认会发到这里' })
  else if (!LIMITS.email.pattern.test(email)) {
    issues.push({ field: 'email', message: '邮箱格式不对，检查一下' })
  }

  // 微信号必填：名录取重的唯一键，也是把人从群里对上的唯一依据
  const wechat = input.wechat.trim()
  if (!wechat) {
    issues.push({ field: 'wechat', message: '请填写微信号（只用于内部匹配，不对外展示）' })
  } else if (!LIMITS.wechat.pattern.test(wechat)) {
    issues.push({ field: 'wechat', message: '微信号只能是字母、数字、下划线，4–30 位' })
  }

  if (input.contact.length > LIMITS.contact.max) {
    issues.push({ field: 'contact', message: `联系方式不能超过 ${LIMITS.contact.max} 字` })
  }

  const kids = Math.trunc(input.kids)
  if (!Number.isFinite(kids) || kids < LIMITS.kids.min || kids > LIMITS.kids.max) {
    issues.push({ field: 'kids', message: `随行儿童数量应在 ${LIMITS.kids.min}–${LIMITS.kids.max} 之间` })
  }

  if (issues.length > 0) return fail(issues)

  return ok({
    ...input,
    name,
    cohort,
    email,
    industry: input.industry as Industry,
    keywords: splitKeywords(input.keywords),
    kids,
  })
}
