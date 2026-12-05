/**
 * PostgreSQL 后端适配器。
 *
 * 通过 server/index.mjs 提供的 REST 接口读写整份快照：
 *   GET /api/snapshot?event=slug
 *   PUT /api/snapshot?event=slug
 *
 * 失败时抛错，由 AppStore 统一降级（落回种子数据 + 顶部状态提示）。
 */
import type { AppSnapshot, Participant, RegisterInput } from '../domain/models'
import { createEmptySnapshot, createSeedSnapshot } from './seed'
import { migrateSnapshot } from './migrate'
import { diffSnapshots } from './diff'
import { clearToken, getPasscode, getToken } from './auth'
import type { Repository } from './repository'
import { DEFAULT_EVENT } from '../domain/config'

const adminHeader = (): Record<string, string> => {
  // 优先用服务端签发的令牌；口令只在登录过程中使用
  const token = getToken()
  if (token) return { 'x-session': token }
  const passcode = getPasscode()
  return passcode ? { 'x-admin-passcode': passcode } : {}
}

export class HttpRepository implements Repository {
  readonly kind = 'http' as const
  /** 服务端最近一次的样子；用来算差异、也用来拿 rev */
  private last: AppSnapshot | null = null
  /** 保存串行化：并发提交会拿同一个 rev，第二个必然 409 */
  private queue: Promise<void> = Promise.resolve()

  constructor(
    private readonly baseUrl: string,
    private readonly eventSlug: string,
  ) {}

  private get endpoint(): string {
    return `${this.baseUrl.replace(/\/$/, '')}/api/snapshot?event=${encodeURIComponent(this.eventSlug)}`
  }

  async load(): Promise<AppSnapshot | null> {
    const response = await fetch(this.endpoint, { headers: { accept: 'application/json' } })
    if (!response.ok) throw new Error(`GET ${this.endpoint} → ${response.status}`)
    const payload = (await response.json()) as { snapshot: unknown }
    if (!payload.snapshot) return null
    const snapshot = migrateSnapshot(payload.snapshot, () => createSeedSnapshot())
    this.last = snapshot
    return snapshot
  }

  /**
   * 保存：默认只发变化的行（O(变更数)）。
   * 第一次保存（还没拿到服务端快照）走整份 PUT；/api/patch 不存在时也回退到 PUT。
   */
  async save(snapshot: AppSnapshot): Promise<void> {
    const run = this.queue.then(() => this.persist(snapshot))
    // 前一次失败不能卡住后面的保存
    this.queue = run.then(
      () => undefined,
      () => undefined,
    )
    return run
  }

  private async persist(snapshot: AppSnapshot): Promise<void> {
    if (!this.last) {
      await this.putFull(snapshot)
      this.last = snapshot
      return
    }

    const ops = diffSnapshots(this.last, snapshot)
    if (ops.length === 0) {
      this.last = snapshot
      return
    }

    const response = await fetch(`${this.baseUrl.replace(/\/$/, '')}/api/patch?event=${encodeURIComponent(this.eventSlug)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...adminHeader() },
      body: JSON.stringify({ rev: this.last.rev, ops }),
    })

    // 旧版服务端没有 /api/patch，退回整份保存
    if (response.status === 404 || response.status === 405 || response.status === 501) {
      await this.putFull(snapshot)
      this.last = snapshot
      return
    }
    if (!response.ok) {
      const error = new Error(`PATCH ${this.endpoint} → ${response.status}`) as Error & { status: number }
      error.status = response.status
      throw error
    }
    const payload = (await response.json().catch(() => ({}))) as { rev?: number }
    this.last = typeof payload.rev === 'number' ? { ...snapshot, rev: payload.rev } : snapshot
  }

  private async putFull(snapshot: AppSnapshot): Promise<void> {
    const response = await fetch(this.endpoint, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', ...adminHeader() },
      body: JSON.stringify(snapshot),
    })
    if (!response.ok) {
      const error = new Error(`PUT ${this.endpoint} → ${response.status}`) as Error & { status: number }
      error.status = response.status
      throw error
    }
  }

  /** 由数据库原子分配编号，并发下不会撞号 */
  async createParticipant(input: RegisterInput): Promise<Participant> {
    const response = await fetch(`${this.baseUrl.replace(/\/$/, '')}/api/register?event=${encodeURIComponent(this.eventSlug)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...adminHeader() },
      body: JSON.stringify({
        ...input,
        keywords: input.keywords.split(/[,，、\s]+/).filter(Boolean),
      }),
    })
    if (response.status === 401) clearToken()
    if (!response.ok) {
      // 把服务端的具体原因带出来，否则用户只看到「提交失败」
      let detail = ''
      try {
        const body = (await response.clone().json()) as { error?: string }
        detail = body?.error ?? ''
      } catch {
        /* 非 JSON 响应就算了 */
      }
      throw new Error(detail || `POST register → ${response.status}`)
    }
    const payload = (await response.json()) as { participant: Participant }
    return payload.participant
  }

  async clear(): Promise<void> {
    await this.save(createEmptySnapshot({ ...DEFAULT_EVENT }))
  }
}
