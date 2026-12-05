/**
 * 启用仓库自带的 git hooks（默认 git 不会用 .githooks）。
 * 跑一次即可：npm run hooks:install
 */
import { execFileSync } from 'node:child_process'
import { chmodSync, existsSync } from 'node:fs'

const hook = '.githooks/pre-push'
if (!existsSync(hook)) {
  console.error('找不到 .githooks/pre-push')
  process.exit(1)
}
chmodSync(hook, 0o755)
execFileSync('git', ['config', 'core.hooksPath', '.githooks'], { stdio: 'inherit' })
console.log('✔ 已启用 .githooks（pre-push 会跑 npm run verify）')
console.log('  临时跳过：git push --no-verify')
