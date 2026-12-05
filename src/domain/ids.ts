/**
 * 品牌类型（Branded Types）。
 *
 * 目的：让 `ParticipantId` 和 `SuggestionId` 在编译期就是两种不同的东西，
 * 传错参数时 tsc 直接报错，而不是等到运行时才发现 id 串了。
 */
import { REGISTRATION_CODE } from './config'

declare const brand: unique symbol

export type Brand<T, B extends string> = T & { readonly [brand]: B }

export type ParticipantId = Brand<string, 'ParticipantId'>
export type NeedId = Brand<string, 'NeedId'>
export type SuggestionId = Brand<string, 'SuggestionId'>
export type RegistrationCode = Brand<string, 'RegistrationCode'>
export type IsoDateTime = Brand<string, 'IsoDateTime'>

/** 生成 UUID v4（浏览器与 Node 18+ 都支持） */
function uuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}

export const newParticipantId = (): ParticipantId => uuid() as ParticipantId
export const newNeedId = (): NeedId => uuid() as NeedId
export const newSuggestionId = (): SuggestionId => uuid() as SuggestionId

export const isoNow = (clock: () => Date = () => new Date()): IsoDateTime =>
  clock().toISOString() as IsoDateTime

/** 生成签到编号：L-001 / L-042 */
export function formatRegistrationCode(sequence: number): RegistrationCode {
  return (
    REGISTRATION_CODE.prefix +
    REGISTRATION_CODE.separator +
    String(sequence).padStart(REGISTRATION_CODE.pad, '0')
  ) as RegistrationCode
}

/** 从编号反解序号；非法编号返回 null（而不是 NaN 到处传播） */
export function sequenceOf(code: string): number | null {
  const prefix = REGISTRATION_CODE.prefix + REGISTRATION_CODE.separator
  if (!code.startsWith(prefix)) return null
  const n = Number(code.slice(prefix.length))
  return Number.isInteger(n) && n > 0 ? n : null
}
