/**
 * 内存适配器：给单元测试和 Storybook 用，也可作为未来 SSR 的降级实现。
 */
import type { AppSnapshot } from '../domain/models'
import type { Repository } from './repository'

export class MemoryRepository implements Repository {
  readonly kind = 'memory' as const

  constructor(private snapshot: AppSnapshot | null = null) {}

  load(): AppSnapshot | null {
    return this.snapshot
  }

  save(snapshot: AppSnapshot): void {
    this.snapshot = snapshot
  }

  clear(): void {
    this.snapshot = null
  }
}
