/**
 * 管理员会话：口令换成一个有过期时间的签名令牌。
 *
 * 为什么不是直接把口令存前端：
 *   - 口令是长期共享密钥，泄漏一次就要全员换
 *   - 令牌能过期、能吊销（改 SESSION_SECRET 即全体失效）
 *   - 服务端可据此判断角色，而不是相信前端说的「我是 admin」
 */
import { createHmac, timingSafeEqual } from 'node:crypto'

const SECRET = process.env.SESSION_SECRET ?? 'dev-session-secret-change-me'
const TTL_MS = 12 * 60 * 60 * 1000 // 12 小时

const sign = (payload) => createHmac('sha256', SECRET).update(payload).digest('base64url')

export function issueToken() {
  const payload = Buffer.from(JSON.stringify({ role: 'admin', exp: Date.now() + TTL_MS })).toString('base64url')
  return { token: `${payload}.${sign(payload)}`, expiresAt: Date.now() + TTL_MS }
}

export function verifyToken(token) {
  if (typeof token !== 'string' || !token.includes('.')) return null
  const [payload, signature] = token.split('.')
  const expected = sign(payload)
  if (signature.length !== expected.length) return null
  if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString())
    if (data.role !== 'admin' || typeof data.exp !== 'number' || data.exp < Date.now()) return null
    return { role: 'admin', expiresAt: data.exp }
  } catch {
    return null
  }
}
