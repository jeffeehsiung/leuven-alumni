/**
 * 存储迁移：把任意历史版本的数据"抬"到当前 schema。
 *
 * 原则：宁可丢弃演示数据重新种子化，也不要把半个对象塞进 UI 里炸掉。
 */
import { DEFAULT_EVENT, STORAGE } from '../domain/config'
import type { AppSnapshot, EventSettings, Participant } from '../domain/models'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

/** 补齐后加的字段；返回 null 表示这条记录不可用 */
function normalizeParticipant(raw: unknown): Participant | null {
  if (!isRecord(raw)) return null
  if (typeof raw.id !== 'string' || typeof raw.name !== 'string') return null
  const contrib = isRecord(raw.contrib)
    ? {
        types: Array.isArray(raw.contrib.types) ? (raw.contrib.types as Participant['contrib']['types']) : [],
        form: typeof raw.contrib.form === 'string' ? (raw.contrib.form as Participant['contrib']['form']) : '',
        note: typeof raw.contrib.note === 'string' ? raw.contrib.note : '',
      }
    : { types: [], form: '' as const, note: '' }

  return {
    ...(raw as unknown as Participant),
    contrib,
  }
}

export function migrateSnapshot(raw: unknown, fallback: () => AppSnapshot): AppSnapshot {
  if (!isRecord(raw)) return fallback()
  if (!Array.isArray(raw.participants)) return fallback()

  // 演示数据没有包袱，直接刷新成最新版，避免用户看到旧演示
  if (raw.demo === true && !Array.isArray(raw.suggestions)) return fallback()

  const participants = raw.participants
    .map(normalizeParticipant)
    .filter((p): p is Participant => p !== null)

  const settings = {
    ...DEFAULT_EVENT,
    ...(isRecord(raw.settings) ? raw.settings : {}),
  } as EventSettings

  return {
    version: STORAGE.schemaVersion,
    demo: raw.demo === true,
    participants,
    needs: Array.isArray(raw.needs) ? (raw.needs as AppSnapshot['needs']) : [],
    suggestions: Array.isArray(raw.suggestions)
      ? (raw.suggestions as AppSnapshot['suggestions'])
      : [],
    settings,
  }
}
