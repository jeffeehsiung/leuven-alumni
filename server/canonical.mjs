/**
 * 服务端的标签正规化。
 *
 * 重要性：客户端会先正规化，但 API 是公开的——有人直接用 curl 传英文，
 * 数据里就会多出一份「Solution Collab」，匹配和筛选立刻分裂。
 * 所以服务端必须再挡一次。
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const MAP = JSON.parse(readFileSync(join(here, 'canonical-map.json'), 'utf8'))

export function canonicalTag(value) {
  const text = String(value ?? '').trim()
  if (!text) return text
  return MAP[text.toLowerCase()] ?? text
}

export function canonicalTags(values) {
  if (!Array.isArray(values)) return []
  const seen = new Set()
  const out = []
  for (const value of values) {
    const canonical = canonicalTag(value)
    if (!canonical || seen.has(canonical)) continue
    seen.add(canonical)
    out.push(canonical)
  }
  return out
}

/** 报名 / patch 写入前，把一个人身上的值词表都收敛一遍 */
export function canonicalParticipant(person) {
  if (!person) return person
  // 空值不要覆盖：数据库有默认值和枚举约束，'' 会直接撞 22P02
  const keep = (value, map) => (value === undefined || value === null || value === '' ? value : map(value))

  return {
    ...person,
    industry: keep(person.industry, canonicalTag),
    companyStage: keep(person.companyStage, canonicalTag),
    needTypes: canonicalTags(person.needTypes),
    interests: {
      bizCollab: canonicalTags(person.interests?.bizCollab),
      bizEvent: canonicalTags(person.interests?.bizEvent),
      socialCollab: canonicalTags(person.interests?.socialCollab),
      socialEvent: canonicalTags(person.interests?.socialEvent),
    },
    contrib: {
      ...person.contrib,
      types: canonicalTags(person.contrib?.types),
      form: keep(person.contrib?.form, canonicalTag),
    },
  }
}
