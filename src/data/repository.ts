/**
 * 仓储端口（Port）。
 *
 * 应用层只依赖这个接口，不关心数据存在 localStorage、内存还是 PostgreSQL。
 * 换存储 = 写一个新的 adapter，业务代码零改动。
 */
import type { AppSnapshot } from '../domain/models'

export interface Repository {
  readonly kind: 'local' | 'memory'
  /** 读不到时返回 null，由上层决定是否用种子数据兜底 */
  load(): AppSnapshot | null
  save(snapshot: AppSnapshot): void
  clear(): void
}
