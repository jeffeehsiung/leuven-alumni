/**
 * 静态漏翻检查：英文模式下会不会漏出中文。
 *
 * 用 TypeScript 解析 JSX（正则做这件事会漏跨行文本和表达式里的字符串）：
 *   1. JSX 文本节点            <p>中文</p>
 *   2. 显示类属性的字符串      placeholder="中文"
 *   3. JSX 表达式里的字符串    {busy ? '抓取中…' : '识别'}
 *
 * 被 tr() / t() / tv() / translate() 包住的中文不算问题。
 * 退出码 1 = 发现漏翻；CI 与 pre-push 都用它。
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'

const ROOT = 'src'
const CJK = /[\u4e00-\u9fa5]/
const DISPLAY_ATTRS = new Set(['placeholder', 'title', 'label', 'hint', 'desc', 'text', 'aria-label'])
const TRANSLATORS = new Set(['tr', 't', 'tv', 'translate'])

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
    if (statSync(path).isDirectory()) out.push(...walk(path))
    else if (name.endsWith('.tsx')) out.push(path)
  }
  return out
}

const isTranslatedArgument = (node) => {
  const parent = node.parent
  if (!parent || !ts.isCallExpression(parent)) return false
  const callee = parent.expression
  const name = ts.isIdentifier(callee) ? callee.text : ts.isPropertyAccessExpression(callee) ? callee.name.text : ''
  return TRANSLATORS.has(name)
}

const problems = []

for (const file of walk(ROOT)) {
  const source = readFileSync(file, 'utf8')
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)

  const report = (node, kind, text) => {
    const clean = text.trim()
    if (!clean || !CJK.test(clean) || isAllowed(file, clean)) return
    const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf))
    problems.push({ file, line: line + 1, kind, text: clean.replace(/\s+/g, ' ') })
  }

  const visit = (node) => {
    if (ts.isJsxText(node)) report(node, 'JSX 文本', node.text)

    if (ts.isJsxAttribute(node) && node.initializer && ts.isStringLiteral(node.initializer)) {
      const attr = node.name.getText(sf)
      if (DISPLAY_ATTRS.has(attr)) report(node.initializer, `${attr} 属性`, node.initializer.text)
    }

    if (ts.isStringLiteral(node) && !isTranslatedArgument(node)) {
      let ancestor = node.parent
      let insideJsx = false
      while (ancestor) {
        if (ts.isJsxExpression(ancestor)) { insideJsx = true; break }
        if (ts.isJsxAttribute(ancestor) || ts.isJsxText(ancestor)) break
        ancestor = ancestor.parent
      }
      if (insideJsx) report(node, '内联字符串', node.text)
    }

    ts.forEachChild(node, visit)
  }
  visit(sf)
}

if (problems.length === 0) {
  console.log('✔ 没有发现未翻译的界面文案')
  process.exit(0)
}

problems.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line)
console.error(`✖ 发现 ${problems.length} 处未翻译的中文界面文案：\n`)
for (const item of problems) {
  console.error(`  ${item.file}:${item.line}  [${item.kind}]  ${item.text.slice(0, 70)}`)
}
console.error(`
修法：在 src/i18n/en.ts 加一条词条，然后把这里换成 {tr('原文')}（带变量的用 tv）。
确认要保留中文（例如语言切换的「中文」），写进 scripts/i18n-allowlist.txt：
  App.tsx|中文
`)
process.exit(1)
