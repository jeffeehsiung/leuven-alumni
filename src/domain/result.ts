/**
 * Result 类型：用返回值表达失败，而不是抛异常。
 * 好处：类型系统强制调用方处理错误分支（exhaustive check）。
 */
export type Result<T, E> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E }

export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value })
export const fail = <E>(error: E): Result<never, E> => ({ ok: false, error })
