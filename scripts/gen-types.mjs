/**
 * 从 db/schema.sql 生成 TypeScript 类型。
 *
 * 为什么：枚举/列定义写在 SQL 里，但应用里又手抄了一份常量。
 * 两边漂移过一次（`拓展交友圈` 只加了前端），报名直接 400。
 * 现在 SQL 是唯一真相，TS 由它生成。
 *
 * 用法：
 *   npm run gen:types     # 重新生成 src/domain/dbTypes.ts
 *   npm run check:types   # CI 用：生成后若有 diff 就失败
 */
import { readFileSync, writeFileSync } from 'node:fs'

const schema = readFileSync('db/schema.sql', 'utf8')

/** 1) 枚举：create type ... as enum (...) + 后续 alter type ... add value */
function collectEnums() {
  const enums = new Map()
  for (const match of schema.matchAll(/create type (\w+) as enum\s*\(([\s\S]*?)\)/gi)) {
    const [, name, body] = match
    enums.set(name, [...body.matchAll(/'([^']+)'/g)].map((m) => m[1]))
  }
  for (const match of schema.matchAll(/alter type (\w+) add value(?: if not exists)? '([^']+)'/gi)) {
    const [, name, value] = match
    const list = enums.get(name) ?? []
    if (!list.includes(value)) list.push(value)
    enums.set(name, list)
  }
  return enums
}

/** 2) 表：列名 + 类型 + 是否可空 */
function collectTables() {
  const tables = new Map()
  for (const match of schema.matchAll(/create table if not exists (\w+)\s*\(([\s\S]*?)\n\);/gi)) {
    const [, name, body] = match
    const columns = []
    for (const line of body.split('\n')) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('--')) continue
      const m = trimmed.match(/^(\w+)\s+([a-z_]+(?:\[\])?)/i)
      if (!m) continue
      const [, column, sqlType] = m
      if (['references', 'check', 'primary', 'unique', 'constraint'].includes(column.toLowerCase())) continue
      columns.push({
        column,
        sqlType: sqlType.toLowerCase(),
        notNull: /\bnot null\b/i.test(trimmed) || /\bprimary key\b/i.test(trimmed),
      })
    }
    tables.set(name, columns)
  }
  return tables
}

const enums = collectEnums()
const tables = collectTables()

const TS = {
  text: 'string',
  uuid: 'string',
  timestamptz: 'string',
  date: 'string',
  smallint: 'number',
  integer: 'number',
  int: 'number',
  bigint: 'number',
  numeric: 'number',
  boolean: 'boolean',
  jsonb: 'unknown',
}

const camel = (name) => name.replace(/_([a-z])/g, (_, c) => c.toUpperCase())
const pascal = (name) => name.split('_').map((part) => part[0].toUpperCase() + part.slice(1)).join('')

function tsType(sqlType) {
  const isArray = sqlType.endsWith('[]')
  const base = sqlType.replace(/\[\]$/, '')
  let type
  if (enums.has(base)) type = pascal(base.replace(/_t$/, ''))
  else type = TS[base] ?? 'unknown'
  return isArray ? `readonly ${type}[]` : type
}

const lines = []
lines.push('/**')
lines.push(' * 由 db/schema.sql 自动生成，不要手改。')
lines.push(' * 重新生成：npm run gen:types')
lines.push(' */')
lines.push('')

for (const [name, values] of enums) {
  const typeName = pascal(name.replace(/_t$/, ''))
  const constName = name.replace(/_t$/, '').toUpperCase()
  lines.push(`export const ${constName} = [`)
  for (const value of values) lines.push(`  ${JSON.stringify(value)},`)
  lines.push('] as const')
  lines.push(`export type ${typeName} = (typeof ${constName})[number]`)
  lines.push('')
}

for (const [name, columns] of tables) {
  const typeName = pascal(name) + 'Row'
  lines.push(`export interface ${typeName} {`)
  for (const column of columns) {
    const nullable = column.notNull ? '' : ' | null'
    lines.push(`  readonly ${camel(column.column)}: ${tsType(column.sqlType)}${nullable}`)
  }
  lines.push('}')
  lines.push('')
}

const output = lines.join('\n')

if (process.argv.includes('--check')) {
  const current = readFileSync('src/domain/dbTypes.ts', 'utf8')
  if (current !== output) {
    console.error('✖ src/domain/dbTypes.ts 与 db/schema.sql 不一致，跑一下 npm run gen:types')
    process.exit(1)
  }
  console.log('✔ 类型与 schema 一致')
  process.exit(0)
}

writeFileSync('src/domain/dbTypes.ts', output)
console.log(`✔ 生成 src/domain/dbTypes.ts（${enums.size} 个枚举，${tables.size} 张表）`)
