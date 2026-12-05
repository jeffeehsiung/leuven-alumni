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

export function createRepository(): Repository {
  const env = import.meta.env
  if (env.VITE_DATA_SOURCE === 'http') {
    return new HttpRepository(env.VITE_API_URL ?? 'http://localhost:8787', env.VITE_EVENT_SLUG ?? DEFAULT_EVENT_SLUG)
  }
  return new LocalStorageRepository()
}
