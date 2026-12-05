/**
 * 内存适配器：给单元测试和 Storybook 用，也可作为未来 SSR 的降级实现。
 */
import type { AppSnapshot } from '../domain/models'
import type { Repository } from './repository'

export class MemoryRepository implements Repository {
  readonly kind = 'memory' as const

  constructor(private snapshot: AppSnapshot | null = null) {}

  async load(): Promise<AppSnapshot | null> {
    return this.snapshot
  }

  async save(snapshot: AppSnapshot): Promise<void> {
    this.snapshot = snapshot
  }

  async clear(): Promise<void> {
    this.snapshot = null
  }
}
