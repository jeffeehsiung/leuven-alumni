/**
 * 仓储端口（Port）—— 异步版。
 *
 * 应用层只依赖这个接口，不关心数据存在 localStorage、内存还是 PostgreSQL。
 * 换存储 = 写一个新的 adapter，业务代码零改动。
 *
 * 为什么是 Promise 而不是同步：
 * 一旦接入网络（PostgREST / 自建 API），同步接口就无法诚实表达延迟与失败。
 * 与其用假的同步包裹，不如把异步性暴露到边界上。
 */
import type { AppSnapshot, Participant, RegisterInput } from '../domain/models'

export type RepositoryKind = 'local' | 'memory' | 'http'

export interface Repository {
  readonly kind: RepositoryKind
  /** 读不到时返回 null，由上层决定是否用种子数据兜底 */
  load(): Promise<AppSnapshot | null>
  save(snapshot: AppSnapshot): Promise<void>
  clear(): Promise<void>
  /**
   * 可选：由存储层原子地创建一位报名者。
   * 远端实现用它避免并发编号冲突；本地实现不提供，退回同步分配。
   */
  createParticipant?(input: RegisterInput): Promise<Participant>
}
