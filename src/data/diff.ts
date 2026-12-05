/**
 * 快照差异 → 行级操作。
 *
 * 为什么需要：以前每次改动都 PUT 整份快照，服务端删掉全部再插回去。
 * 千人规模下改一个字也要写 1000 行，O(n)。改成只发变化的行，O(变更数)。
 *
 * 关键点：快照是不可变的，没改过的对象保持同一引用，
 * 所以先用 `===` 快速跳过，只有引用变了的才做深比较。
 */
import type { AppSnapshot } from '../domain/models'

export type PatchOp =
  | {
      readonly entity: 'participant' | 'need' | 'suggestion' | 'ledger' | 'person' | 'event'
      readonly action: 'upsert' | 'delete'
      readonly id: string
      readonly data?: unknown
    }
  | { readonly entity: 'settings'; readonly data: unknown }
  | {
      readonly entity: 'extras'
      readonly data: {
        readonly feedback: unknown
        readonly sponsors: unknown
        readonly notifications: unknown
      }
    }

type WithId = { readonly id: string }

function diffList<T extends WithId>(
  prev: readonly T[],
  next: readonly T[],
  entity: PatchOp extends { entity: infer E } ? E : never,
): PatchOp[] {
  const ops: PatchOp[] = []
  const prevMap = new Map(prev.map((item) => [item.id, item]))
  const nextMap = new Map(next.map((item) => [item.id, item]))

  for (const [id, item] of nextMap) {
    const before = prevMap.get(id)
    // 引用相同 = 没改过，跳过（不可变快照的红利）
    if (before === item) continue
    if (!before || JSON.stringify(before) !== JSON.stringify(item)) {
      ops.push({ entity, action: 'upsert', id, data: item } as PatchOp)
    }
  }
  for (const id of prevMap.keys()) {
    if (!nextMap.has(id)) ops.push({ entity, action: 'delete', id } as PatchOp)
  }
  return ops
}

export function diffSnapshots(prev: AppSnapshot, next: AppSnapshot): PatchOp[] {
  const ops: PatchOp[] = [
    ...diffList(prev.participants, next.participants, 'participant'),
    ...diffList(prev.needs, next.needs, 'need'),
    ...diffList(prev.suggestions, next.suggestions, 'suggestion'),
    ...diffList(prev.ledger, next.ledger, 'ledger'),
    ...diffList(prev.people, next.people, 'person'),
    ...diffList(prev.events, next.events, 'event'),
  ]

  if (JSON.stringify(prev.settings) !== JSON.stringify(next.settings)) {
    ops.push({ entity: 'settings', data: next.settings })
  }

  const extrasChanged =
    prev.feedback !== next.feedback ||
    prev.sponsors !== next.sponsors ||
    prev.notifications !== next.notifications
  if (extrasChanged) {
    ops.push({
      entity: 'extras',
      data: {
        feedback: next.feedback,
        sponsors: next.sponsors,
        notifications: next.notifications,
      },
    })
  }
  return ops
}
