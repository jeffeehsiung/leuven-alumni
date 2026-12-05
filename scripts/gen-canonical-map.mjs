/**
 * 从 src/i18n/en.ts 生成 server 用的「英文 → 中文」映射。
 * 服务端是 .mjs，不能直接 import TS，所以生成一份 JSON 随仓库提交。
 * 改完译法后跑一次：npm run gen:canonical
 */
import { readFileSync, writeFileSync } from 'node:fs'

const source = readFileSync('src/i18n/en.ts', 'utf8')

// 只收「值词表」：行业、需求、活动形式、公司阶段、兴趣标签、贡献、专业、饮食、建议分类/状态
// 界面文案（概览、后台…）不能进映射，否则自由文本里的 "overview" 会被改写
const config = readFileSync('src/domain/config.ts', 'utf8')
const vocab = new Set()
const lists = [
  'INDUSTRIES', 'NEED_TYPES', 'EVENT_KINDS', 'COMPANY_STAGES', 'PROGRAM_HINTS',
  'DIETARY_HINTS', 'CONTRIB_TYPES', 'CONTRIB_FORMS',
  'BIZ_COLLAB_TAGS', 'BIZ_EVENT_TAGS', 'SOCIAL_COLLAB_TAGS', 'SOCIAL_EVENT_TAGS',
  'SUGGESTION_CATEGORIES', 'SUGGESTION_STATUSES', 'SPONSOR_TIERS',
]
for (const name of lists) {
  const match = config.match(new RegExp(`export const ${name}[^=]*= \\[([\\s\\S]*?)\\] as const`))
  if (!match) continue
  for (const item of match[1].matchAll(/'([^']+)'/g)) vocab.add(item[1])
}

const map = {}
for (const match of source.matchAll(/^\s{2}"([^"]+)": "([^"]*)",$/gm)) {
  const [, zh, en] = match
  if (vocab.size > 0 && !vocab.has(zh)) continue
  const key = en.trim().toLowerCase()
  if (!key) continue
  if (!(key in map)) map[key] = zh
}
writeFileSync('server/canonical-map.json', JSON.stringify(map, null, 0) + '\n')
console.log(`✔ 生成 ${Object.keys(map).length} 条映射 → server/canonical-map.json`)
