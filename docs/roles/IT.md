---
name: kuleuven-alumni-it
description: IT 志愿者的操作手册——日常巡检、备份恢复、部署上线、故障处理、密钥管理。
---

# IT 手册

你不写业务代码也能维护这套系统。日常只有三件事：**看监控、做备份、别让密钥泄露**。

## 一、每周 5 分钟巡检

| 检查 | 怎么看 | 正常 |
|---|---|---|
| 网站活着 | 打开线上地址 | 3 秒内出来 |
| 接口活着 | 打开 `https://你的API/api/health` | `{"ok":true}` |
| 监控没报警 | UptimeRobot 后台 | 全绿 |
| 备份还在 | 本地 `backup/` 文件夹 | 最近 7 天有一次 |

## 二、备份（唯一不能忘的事）

**每次活动当天，活动结束后立刻做一次：**

1. 后台 → 导出 JSON 备份
2. 后台 → 导出 CSV（校友名单）和 建议 CSV
3. 三个文件一起放到两个地方：本地硬盘 + 云盘
4. 文件名带日期：`leuven-20270612.json`

**恢复**：后台 → 导入 JSON 备份 → 选择文件。导入会覆盖当前数据，动作前先导一次。

## 三、部署

完整步骤见 [../16-上线部署手册.md](../16-上线部署手册.md)。最短路径：

```
前端： GitHub push → GitHub Pages 自动构建
后端： fly deploy（或 cloudflared tunnel 指向家里的 Linux）
数据库： Neon 免费实例，连接串放 Fly secrets
```

**你只需要记住**：改前端 `git push`；改后端 `fly deploy`；改数据库跑 SQL。

## 四、故障处理三步

1. **看日志**
   - 前端：浏览器 F12 → Console
   - 后端：`fly logs` 或 `journalctl -u leuven-api`
2. **回滚**
   - 前端：GitHub → 上一次成功的 Actions → Re-run
   - 后端：`fly releases` 看历史，`fly deploy --image <上一个>`
3. **恢复数据**
   - 后台导入最近一次 JSON 备份

**不要**在故障时点「清空数据」。

## 五、密钥怎么管（重点）

| 密钥 | 放哪 | 谁能看 |
|---|---|---|
| 数据库连接串 | Fly secrets / 服务器环境变量 | 只有你 |
| Resend API Key | 同上 | 只有你 |
| 企业微信 Webhook | 同上 | 会长、你 |
| GitHub Token | 密码管理器 | 只有你 |

**永远不要**：
- ❌ 写进代码或 README
- ❌ 发在群里
- ❌ 提交到 Git（仓库是公开的）

用密码管理器（Bitwarden 免费版够用）建一个共享保险库，放「校友会 IT」文件夹。

## 六、给别人开权限的原则

- 只给需要的人，只给需要的范围
- 离任当天撤销
- 每半年清一次权限名单

## 七、你要知道的三条命令

```bash
# 看后端日志
fly logs

# 连数据库
psql "$DATABASE_URL"

# 本地跑一遍接口
DATABASE_URL=postgresql://localhost/leuven_alumni node server/index.mjs
```

## 八、交接检查表

- [ ] 密码管理器里的条目已转移
- [ ] Fly / Neon / Cloudflare / Resend 账号已加新管理员
- [ ] 最近一次备份的路径告诉对方
- [ ] 监控报警邮箱改成对方的
