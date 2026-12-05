/**
 * 静态漏翻检查：英文模式下会不会漏出中文。
 *
 * 只扫「会渲染成界面文字」的位置，不扫业务数据：
 *   - JSX 文本节点：>中文<
 *   - 显示类属性：placeholder / title / label / hint / desc / text / aria-label
 *   - JSX 表达式里的模板字符串
 *
 * 已经被 tr()/t()/tv() 包住的中文不算问题（它们会被翻译）。
 * 用户数据、常量表、种子数据都在 .ts 里，不会被扫到。
 *
 * 退出码 1 = 发现漏翻；CI 与 pre-push 都会用它。
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = 'src'
const STRICT = process.argv.includes('--strict')
const CJK = /[\u4e00-\u9fa5]/
const DISPLAY_ATTRS = ['placeholder', 'title', 'label', 'hint', 'desc', 'text', 'aria-label']

/** 允许保留中文的地方：语言切换的「中文」选项等 */
const ALLOWLIST = existsSync('scripts/i18n-allowlist.txt')
  ? readFileSync('scripts/i18n-allowlist.txt', 'utf8')
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'))
  : []

const isAllowed = (file, text) =>
  ALLOWLIST.some((rule) => {
    const [ruleFile, ...rest] = rule.split('|')
    const ruleText = rest.join('|').trim()
    return (ruleFile === '*' || file.endsWith(ruleFile.trim())) && text.includes(ruleText)
  })

function walk(dir) {
  const out = []
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    const stat = statSync(path)
    if (stat.isDirectory()) out.push(...walk(path))
    else if (/\.tsx$/.test(name)) out.push(path)
  }
  return out
}

const problems = []

for (const file of walk(ROOT)) {
  if (file.includes('src/i18n/')) continue
  const source = readFileSync(file, 'utf8')
  const lines = source.split('\n')

  lines.forEach((line, index) => {
    // 注释行跳过
    const trimmed = line.trim()
    if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) return

    // 1) JSX 文本节点：>中文<
    for (const match of line.matchAll(/>\s*([^<>{}]*[\u4e00-\u9fa5][^<>{}]*?)\s*</g)) {
      const text = match[1].trim()
      if (!text || !CJK.test(text)) continue
      if (isAllowed(file, text)) continue
      problems.push({ file, line: index + 1, kind: 'JSX 文本', text })
    }

    // 2) 显示类属性："中文"
    for (const attr of DISPLAY_ATTRS) {
      const pattern = new RegExp(`${attr}="([^"]*[\\u4e00-\\u9fa5][^"]*)"`, 'g')
      for (const match of line.matchAll(pattern)) {
        const text = match[1].trim()
        if (isAllowed(file, text)) continue
        problems.push({ file, line: index + 1, kind: `${attr} 属性`, text })
      }
    }

    // 3) 模板字符串：默认跳过（多是文件名、日志、动态拼接），--strict 才检查
    if (STRICT) {
      for (const match of line.matchAll(/`([^`]*[\u4e00-\u9fa5][^`]*)`/g)) {
        const text = match[1].trim()
        if (/tr\(|\bt\(/.test(text)) continue
        if (isAllowed(file, text)) continue
        problems.push({ file, line: index + 1, kind: '模板字符串', text: text.slice(0, 40) })
      }
    }
  })
}

if (problems.length === 0) {
  console.log('✔ 没有发现未翻译的界面文案')
  process.exit(0)
}

console.error(`✖ 发现 ${problems.length} 处未翻译的中文界面文案：\n`)
for (const item of problems) {
  console.error(`  ${item.file}:${item.line}  [${item.kind}]  ${item.text}`)
}
console.error(`
修法：在 src/i18n/en.ts 加一条词条，然后把这里换成 {tr('原文')}。
确认要保留中文（例如语言切换的「中文」），写进 scripts/i18n-allowlist.txt：
  App.tsx|中文
`)
process.exit(1)
