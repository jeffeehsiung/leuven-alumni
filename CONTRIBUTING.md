# 参与贡献

谢谢你愿意帮忙。这个项目由志愿者维护，所以**我们把「好合并」看得比「功能多」更重要**。

## 最快的方式：不需要任何权限

1. Fork 这个仓库
2. 在你自己那边改
3. 开一个 Pull Request
4. 维护者 review 后合并

你不需要被加进组织，也不需要写权限。这是开源的标准做法，也是对双方最安全的。

## 本地跑起来

```bash
npm install
npm run hooks:install   # 一次性：启用 push 前自动检查
npm run dev             # http://localhost:5273
npm run verify          # 类型 + 单测 + 导入器测试 + 构建
```

完整说明见 [DEVELOPER.md](DEVELOPER.md)。

## 提交前

`npm run verify` 里包含 `npm run check:i18n`：扫描所有 `.tsx`，只要界面里出现没被
`tr()` 包裹的中文就会失败。确认要保留中文（例如语言切换按钮），加进
`scripts/i18n-allowlist.txt`。

## 提交前必须做的事

- [ ] `npm run verify` 通过（装了 hook 的话 push 时会自动拦）
- [ ] 改了 UI 的话，跑一遍 `node scripts/audit.mjs`
- [ ] 没有提交任何密钥、`.env`、真实校友数据

> `npm run build` 只检查生产代码；测试文件的类型错误由 `npm run typecheck` 抓，
> 这样测试写坏不会拖垮线上部署。

## 代码约定（四条）

1. **不写魔法值**。常量放 `src/domain/config.ts`。
2. **实体用 `readonly`**，改状态就造新对象。
3. **失败用 `Result`**，不要抛异常。
4. **页面不计算**，统计放 `src/app/selectors.ts`。

## PR 怎么写

标题：`类型: 一句话`，类型用 `feat` / `fix` / `docs` / `refactor` / `test`。

描述里写清三件事：

1. **解决了什么问题**（不是「改了什么代码」）
2. **怎么验证的**（截图 / 测试 / 手动步骤）
3. **有没有破坏性变更**

小 PR 优先。一个 PR 只做一件事，评审快十倍。

## 什么样的 PR 会被合并

- 修复 bug、补测试、改文档：几乎都会合并
- 新的界面细节：先开 Issue 聊，避免白做
- 大的架构变动：一定要先开 Issue
- 加依赖：需要说明为什么不用现有代码

## 不会被合并的

- 提交密钥、真实个人信息
- 把数据发到第三方（分析、追踪脚本）
- 和活动无关的功能（这首先是个校友会工具）
- 大段 AI 生成的、没人看得懂的代码

## 行为准则

见 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。一句话：**对事不对人**。
