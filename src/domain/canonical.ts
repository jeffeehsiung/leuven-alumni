/**
 * 标签正规化：中文和英文都收敛到同一个值（中文常量）。
 *
 * 为什么需要：
 *   数据里只存一份，展示时才翻译。但只要有一个入口把英文写进去
 *   （导入、API、手填），就会出现「技术合作」和「Solution Collab」两条，
 *   于是匹配、筛选、换桌全部把同一个人算成两个。
 *
 * 所以：**所有入口先过 canonicalTag()**，存储永远是中文常量。
 */
import { EN } from '../i18n/en'

/** 英文（小写）→ 中文常量 */
const EN_TO_ZH = new Map<string, string>()
for (const [zh, en] of Object.entries(EN)) {
  const key = en.trim().toLowerCase()
  // 同一个英文可能对应多个中文（如 Business events），保留第一个
  if (!EN_TO_ZH.has(key)) EN_TO_ZH.set(key, zh)
}

/**
 * 把一个标签收敛成规范值。
 * 已经是中文常量 → 原样返回；是英文（任意大小写）→ 换成对应中文；都不匹配 → 原样返回（自由文本）。
 */
export function canonicalTag(value: string): string {
  const key = value.trim()
  if (!key) return key
  if (Object.prototype.hasOwnProperty.call(EN, key)) return key
  return EN_TO_ZH.get(key.toLowerCase()) ?? key
}

/** 批量正规化，去重并保序 */
export function canonicalTags(values: readonly string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const value of values) {
    const canonical = canonicalTag(value)
    if (!canonical || seen.has(canonical)) continue
    seen.add(canonical)
    out.push(canonical)
  }
  return out
}
