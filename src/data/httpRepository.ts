/**
 * PostgreSQL 后端适配器。
 *
 * 通过 server/index.mjs 提供的 REST 接口读写整份快照：
 *   GET /api/snapshot?event=slug
 *   PUT /api/snapshot?event=slug
 *
 * 失败时抛错，由 AppStore 统一降级（落回种子数据 + 顶部状态提示）。
 */
import type { AppSnapshot } from '../domain/models'
import { createEmptySnapshot, createSeedSnapshot } from './seed'
import { migrateSnapshot } from './migrate'
import type { Repository } from './repository'
import { DEFAULT_EVENT } from '../domain/config'

export class HttpRepository implements Repository {
  readonly kind = 'http' as const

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
    return migrateSnapshot(payload.snapshot, () => createSeedSnapshot())
  }

  async save(snapshot: AppSnapshot): Promise<void> {
    const response = await fetch(this.endpoint, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(snapshot),
    })
    if (!response.ok) throw new Error(`PUT ${this.endpoint} → ${response.status}`)
  }

  async clear(): Promise<void> {
    await this.save(createEmptySnapshot({ ...DEFAULT_EVENT }))
  }
}
