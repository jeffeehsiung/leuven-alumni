/**
 * 轻量 i18n：用「中文原文」当 key，英文查表。
 *
 * 为什么这么做：
 *   - 不用维护两套 key 命名，改文案时不会出现 key 对不上的幽灵
 *   - 漏翻的地方自动退回中文，不会白屏或显示 `errors.unknown`
 *   - 没有引入 i18next 之类的依赖，字典就是一个对象
 */
import { useSyncExternalStore } from 'react'
import { EN } from './en'

export type Lang = 'zh' | 'en'

const KEY = 'leuven-lang'
const listeners = new Set<() => void>()

function detect(): Lang {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('lang')
    if (fromUrl === 'en' || fromUrl === 'zh') return fromUrl
    const stored = localStorage.getItem(KEY)
    if (stored === 'en' || stored === 'zh') return stored
    // 国际访客：浏览器不是中文就默认英文
    if (!/^zh/i.test(navigator.language ?? '')) return 'en'
  } catch {
    /* ignore */
  }
  return 'zh'
}

let lang: Lang = typeof window === 'undefined' ? 'zh' : detect()

export function getLang(): Lang {
  return lang
}

export function setLang(next: Lang): void {
  lang = next
  try {
    localStorage.setItem(KEY, next)
    // 把 ?lang 同步到地址栏，方便分享指定语言
    const url = new URL(window.location.href)
    url.searchParams.set('lang', next)
    window.history.replaceState({}, '', url)
  } catch {
    /* ignore */
  }
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useLang(): Lang {
  return useSyncExternalStore(subscribe, getLang, getLang)
}

/** 翻译一句中文；没有对应英文就返回原文 */
export function translate(text: string): string {
  if (lang === 'zh') return text
  return EN[text] ?? text
}

/** 带变量的句子：{n} 这种占位符 */
export function translateVars(text: string, vars: Record<string, string | number>): string {
  const template = translate(text)
  return template.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? `{${name}}`))
}

/** 给不方便用 hook 的地方（纯组件、非组件函数）用的简写 */
export const tr = translate

/** 组件里用：const { t, tv } = useI18n() */
export function useI18n() {
  const current = useLang()
  return {
    lang: current,
    t: (text: string) => (current === 'zh' ? text : EN[text] ?? text),
    tv: (text: string, vars: Record<string, string | number>) => {
      const template = current === 'zh' ? text : EN[text] ?? text
      return template.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? `{${name}}`))
    },
  }
}
