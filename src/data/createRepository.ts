/**
 * 仓储工厂：根据构建期环境变量选择适配器。
 *
 *   VITE_DATA_SOURCE=http VITE_API_URL=http://localhost:8787 npm run dev
 *
 * 默认（不设变量）走 localStorage —— GitHub Pages 静态部署不需要后端。
 */
import { HttpRepository } from './httpRepository'
import { LocalStorageRepository } from './localRepository'
import type { Repository } from './repository'

const DEFAULT_EVENT_SLUG = '2027-shanghai'

/**
 * 活动 slug 的优先级：
 *   1. URL 上的 ?event=xxx  —— 用来开一个隔离的「沙盒活动」做演示，不改构建
 *   2. 构建期变量 VITE_EVENT_SLUG
 *   3. 默认值
 *
 * 因为参与者都是按 event_id 隔离的，换一个 slug 就等于换了一套干净数据，
 * 不需要另建数据库。
 */
function resolveSlug(fallback: string): string {
  if (typeof window !== 'undefined') {
    const fromUrl = new URLSearchParams(window.location.search).get('event')
    if (fromUrl && /^[a-z0-9-]{1,40}$/i.test(fromUrl)) return fromUrl
  }
  return fallback
}

/** 当前页面用的活动 slug（供 UI 判断是否在预览/沙盒环境） */
export function resolveEventSlug(): string {
  const env = import.meta.env
  return resolveSlug(env.VITE_EVENT_SLUG ?? DEFAULT_EVENT_SLUG)
}

export function createRepository(): Repository {
  const env = import.meta.env
  if (env.VITE_DATA_SOURCE === 'http') {
    const slug = resolveEventSlug()
    return new HttpRepository(env.VITE_API_URL ?? 'http://localhost:8787', slug)
  }
  return new LocalStorageRepository()
}
