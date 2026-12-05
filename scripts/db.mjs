#!/usr/bin/env node
/**
 * 用 .env 里的 DATABASE_URL 调 psql。
 * 为什么不用 `source .env`：连接串常带 `&channel_binding=require`，
 * bash 会把 `&` 当后台运行符，赋值只生效在子 shell 里，变量读到的是空值。
 *
 * 用法：
 *   node scripts/db.mjs -f db/schema.sql
 *   node scripts/db.mjs -c "select count(*) from participants"
 */
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

const envFile = readFileSync('.env', 'utf8')
const line = envFile.split('\n').find((l) => l.startsWith('DATABASE_URL='))
if (!line) {
  console.error('❌ .env 里没有 DATABASE_URL')
  process.exit(1)
}
const databaseUrl = line.slice('DATABASE_URL='.length).trim()
if (!databaseUrl) {
  console.error('❌ DATABASE_URL 是空的')
  process.exit(1)
}

const psqlBin = process.env.PSQL_BIN ?? 'psql'
const result = spawnSync(psqlBin, [databaseUrl, ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: { ...process.env, PGSSLMODE: 'require' },
})
process.exit(result.status ?? 1)
