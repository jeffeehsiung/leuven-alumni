/**
 * localStorage 适配器。
 * 除了读写，它还负责：容错（解析失败回退）、配额溢出静默降级、首次种子化。
 */
import { STORAGE } from '../domain/config'
import type { AppSnapshot } from '../domain/models'
import { createSeedSnapshot } from './seed'
import { migrateSnapshot } from './migrate'
import type { Repository } from './repository'

export class LocalStorageRepository implements Repository {
  readonly kind = 'local' as const

  constructor(
    private readonly storageKey: string = STORAGE.key,
    private readonly seed: () => AppSnapshot = createSeedSnapshot,
  ) {}

  private get storage(): Storage | null {
    try {
      return typeof localStorage === 'undefined' ? null : localStorage
    } catch {
      return null
    }
  }

  async load(): Promise<AppSnapshot | null> {
    const storage = this.storage
    if (!storage) return this.seed()
    try {
      const raw = storage.getItem(this.storageKey)
      if (!raw) return this.seed()
      return migrateSnapshot(JSON.parse(raw), this.seed)
    } catch {
      return this.seed()
    }
  }

  async save(snapshot: AppSnapshot): Promise<void> {
    const storage = this.storage
    if (!storage) return
    try {
      storage.setItem(this.storageKey, JSON.stringify(snapshot))
    } catch {
      // 配额溢出 / 隐私模式：内存里仍然是新的，只是不持久化
    }
  }

  async clear(): Promise<void> {
    const storage = this.storage
    if (!storage) return
    try {
      storage.removeItem(this.storageKey)
    } catch {
      // ignore
    }
  }
}
