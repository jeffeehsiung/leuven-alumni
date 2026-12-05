/**
 * 导入器注册表（Registry + Strategy）。
 *
 * 为什么这么拆：
 *   - 每加一个平台 = 新增一个 adapter 文件 + 在 ADAPTERS 里加一行，
 *     server/index.mjs 完全不用改（开闭原则）
 *   - 所有 adapter 实现同一个接口 { id, label, hosts, extract(html) }，
 *     调用方只认接口，不认平台
 *   - hosts 建一次 Map，解析时 O(1) 命中；extract 是 O(n) 单次扫描
 */
import { fetchPage } from './shared.mjs'
import { huodongxingAdapter } from './huodongxing.mjs'
import { glueupAdapter } from './glueup.mjs'

export const ADAPTERS = [huodongxingAdapter, glueupAdapter]

/** host → adapter，O(1) 查找 */
const HOST_INDEX = new Map()
for (const adapter of ADAPTERS) {
  for (const host of adapter.hosts) HOST_INDEX.set(host, adapter)
}

export class ImportError extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}

export function supportedPlatforms() {
  return ADAPTERS.map((adapter) => ({ id: adapter.id, label: adapter.label, hosts: adapter.hosts }))
}

/** 时间 O(1) */
export function resolveAdapter(hostname) {
  const host = hostname.toLowerCase()
  return HOST_INDEX.get(host) ?? HOST_INDEX.get(host.replace(/^www\./, '')) ?? null
}

/**
 * 入口：URL → 标准化草稿。
 * 时间 O(n)（抓取 + 解析），空间 O(n)（HTML）。
 */
export async function importFromUrl(rawUrl) {
  let url
  try {
    url = new URL(rawUrl)
  } catch {
    throw new ImportError('bad-url', '链接格式不对')
  }
  if (!/^https?:$/.test(url.protocol)) {
    throw new ImportError('bad-url', '只支持 http(s) 链接')
  }

  const adapter = resolveAdapter(url.hostname)
  if (!adapter) {
    const list = ADAPTERS.map((item) => item.label).join('、')
    throw new ImportError('unsupported', `暂不支持 ${url.hostname}，目前支持：${list}`)
  }

  const html = await fetchPage(url)
  const draft = adapter.extract(html, url)

  if (!draft.title) {
    throw new ImportError('parse', '页面结构变了，没解析出活动标题。可以改用「粘贴文字」')
  }
  return { adapter: adapter.id, draft }
}
