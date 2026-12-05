/**
 * 数据库枚举与应用常量必须一致。
 *
 * 之前 `拓展交友圈` 只加到了前端常量里，数据库枚举没跟上，
 * 用户一勾「New friends」报名就 400。这个测试就是防这类漂移。
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  COMPANY_STAGES,
  CONTRIB_FORMS,
  CONTRIB_TYPES,
  INDUSTRIES,
  NEED_TYPES,
  SUGGEST_CATS,
  SUGGEST_STATUSES,
} from './config'

const schema = readFileSync('db/schema.sql', 'utf8')

/** 从 schema.sql 里取出某个枚举的成员 */
function enumValues(typeName: string): string[] {
  // create type xxx as enum ( 'a', 'b' );
  const create = new RegExp(`create type ${typeName} as enum\\s*\\(([\\s\\S]*?)\\)`, 'i')
  const match = schema.match(create)
  if (!match) return []
  const values = match[1].match(/'([^']+)'/g) ?? []
  return values.map((item) => item.slice(1, -1))
}

/** 后面用 ALTER TYPE 补的值也算 */
function addedValues(typeName: string): string[] {
  const pattern = new RegExp(`alter type ${typeName} add value(?: if not exists)? '([^']+)'`, 'gi')
  return [...schema.matchAll(pattern)].map((match) => match[1])
}

const all = (typeName: string) => [...enumValues(typeName), ...addedValues(typeName)]

describe('数据库枚举与应用常量一致', () => {
  it('需求类型', () => {
    for (const value of NEED_TYPES) expect(all('need_type_t'), value).toContain(value)
  })

  it('行业', () => {
    for (const value of INDUSTRIES) expect(all('industry_t'), value).toContain(value)
  })

  it('公司阶段', () => {
    for (const value of COMPANY_STAGES) expect(all('company_stage_t'), value).toContain(value)
  })

  it('贡献类型', () => {
    for (const value of CONTRIB_TYPES) expect(all('contrib_type_t'), value).toContain(value)
  })

  it('贡献形式', () => {
    for (const value of CONTRIB_FORMS) expect(all('contrib_form_t'), value).toContain(value)
  })

  it('建议分类与状态', () => {
    for (const value of SUGGEST_CATS) expect(all('suggest_cat_t'), value).toContain(value)
    for (const value of SUGGEST_STATUSES) expect(all('suggest_status_t'), value).toContain(value)
  })
})
