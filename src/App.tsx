import { useEffect, useMemo, useState } from 'react'
import { store, useApp, useStoreStatus } from './app/store'
import { resolveEventSlug } from './data/createRepository'
import { KNOWN_EVENT_EN } from './domain/knownEvents'
import { apiBase, getPasscode, needsPasscode, setPasscode, verifyPasscode } from './data/auth'
import { canAccess, setRole, useRole } from './app/roles'
import { ROLES, ROLE_LABEL, type TabId } from './domain/config'
import { setLang, useI18n, type Lang } from './i18n'
import { Modal } from './ui'
import Events from './pages/Events'
import Dashboard from './pages/Dashboard'
import Register from './pages/Register'
import Wall from './pages/Wall'
import Cards from './pages/Cards'
import Needs from './pages/Needs'
import Feedback from './pages/Feedback'
import CheckIn from './pages/CheckIn'
import Seating from './pages/Seating'
import Admin from './pages/Admin'
import Ledger from './pages/Ledger'
import Stats from './pages/Stats'

const TABS: ReadonlyArray<{ id: TabId; label: string; icon: string }> = [
  { id: 'home', label: '概览', icon: '◎' },
  { id: 'events', label: '活动', icon: '◈' },
  { id: 'register', label: '报名', icon: '＋' },
  { id: 'wall', label: '名帖墙', icon: '▦' },
  { id: 'cards', label: '电子名片', icon: '▤' },
  { id: 'needs', label: '需求墙', icon: '≡' },
  { id: 'stats', label: '数据', icon: '◔' },
  { id: 'feedback', label: '建议区', icon: '✎' },
  { id: 'checkin', label: '现场签到', icon: '✓' },
  { id: 'seating', label: '换桌分组', icon: '⇄' },
  { id: 'ledger', label: '记账', icon: '¥' },
  { id: 'admin', label: '后台', icon: '⚙' },
]

function daysUntil(dateStr: string): number {
  const target = new Date(dateStr + 'T09:00:00')
  return Math.ceil((target.getTime() - Date.now()) / 86400000)
}

export default function App() {
  const { t, tv, lang } = useI18n()
  const [passOpen, setPassOpen] = useState(false)
  const [passInput, setPassInput] = useState('')
  const [passError, setPassError] = useState('')

  const sandboxSlug = (() => {
    const slug = resolveEventSlug()
    return slug === 'demo' || slug === 'preview' ? slug : ''
  })()

  const [allEvents, setAllEvents] = useState<{ slug: string; name: string; nameEn?: string; date: string }[]>([])
  const [tab, setTab] = useState(() => {
    try {
      const fromUrl = new URLSearchParams(window.location.search).get('tab')
      return fromUrl && TABS.some((item) => item.id === fromUrl) ? fromUrl : 'home'
    } catch {
      return 'home'
    }
  })
  const state = useApp()
  const { ready, sync } = useStoreStatus()
  const role = useRole()
  const allowed = TABS.filter((item) => canAccess(role, item.id))
  const activeTab = allowed.some((item) => item.id === tab) ? tab : allowed[0].id
  // 顶部展示「最近一场即将到来的活动」；没有就用控制台当前绑定的活动
  const spotlight = useMemo(() => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const upcoming = state.events
      .filter((event) => event.status === 'upcoming')
      .filter((event) => new Date(event.date + 'T23:59:59') >= today)
      .sort((a, b) => a.date.localeCompare(b.date))[0]
    if (upcoming) {
      return {
        title: lang === 'en' && upcoming.titleEn ? upcoming.titleEn : upcoming.title,
        venue: lang === 'en' && upcoming.venueEn ? upcoming.venueEn : upcoming.venue,
        date: upcoming.date,
        slug: upcoming.slug,
      }
    }
    return {
      title: lang === 'en' && state.settings.eventNameEn ? state.settings.eventNameEn : state.settings.eventName,
      venue: lang === 'en' && state.settings.venueEn ? state.settings.venueEn : state.settings.venue,
      date: state.settings.eventDate,
      slug: '',
    }
  }, [state.events, state.settings, lang])

  const consoleEvent = lang === 'en' && state.settings.eventNameEn ? state.settings.eventNameEn : state.settings.eventName
  // 倒计时跟着控制台正在看的活动；「下一场」由横幅提示
  const days = useMemo(() => daysUntil(state.settings.eventDate), [state.settings.eventDate])

  useEffect(() => {
    void store.init()
  }, [])

  // 切换器要列出「所有活动」，不能只看当前快照里的 events 数组
  useEffect(() => {
    if (!needsPasscode()) return
    let cancelled = false
    void (async () => {
      try {
        const response = await fetch(`${apiBase().replace(/\/$/, '')}/api/events`)
        if (!response.ok) return
        const body = (await response.json()) as { events: { slug: string; name: string; nameEn?: string; date: string }[] }
        if (!cancelled) setAllEvents(body.events ?? [])
      } catch {
        /* 离线就用快照里的 */
      }
    })()
    return () => {
      cancelled = true
    }
  }, [state.settings.eventDate])

  // 滚动入场：只对当前页面的直接子卡片生效，IntersectionObserver 驱动
  useEffect(() => {
    if (!ready) return
    const nodes = Array.from(document.querySelectorAll<HTMLElement>('.main .stack > *'))
    if (nodes.length === 0) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      nodes.forEach((node) => node.classList.add('is-in'))
      return
    }
    nodes.forEach((node) => node.classList.add('reveal'))
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in')
            observer.unobserve(entry.target)
          }
        }
      },
      { threshold: 0.06, rootMargin: '0px 0px -8% 0px' },
    )
    nodes.forEach((node) => observer.observe(node))
    return () => observer.disconnect()
  }, [activeTab, ready])

  const submitPasscode = async () => {
    const ok = await verifyPasscode(apiBase(), passInput.trim())
    if (!ok) {
      setPassError('口令不对')
      return
    }
    setPasscode(passInput.trim())
    setPassOpen(false)
    setRole('admin')
    setTab('home')
  }

  const go = (id: string) => {
    setTab(id)
    // 同步到地址栏，刷新/分享后还停在同一个标签
    try {
      const url = new URL(window.location.href)
      if (id === 'home') url.searchParams.delete('tab')
      else url.searchParams.set('tab', id)
      window.history.replaceState(null, '', url.toString())
    } catch {
      /* ignore */
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="app-shell">
      <div className="mesh" aria-hidden="true" />

      {spotlight.slug && spotlight.slug !== resolveEventSlug() ? (
        <div className="switch-banner">
          <span>
            {tv('下一场：{x}', { x: spotlight.title })} · {spotlight.date} ·{' '}
            {tv('{n} 天后开场', { n: Math.max(0, daysUntil(spotlight.date)) })}
            <span className="muted small"> — {t('当前控制台在管理另一场活动')}</span>
          </span>
          <button
            className="btn btn-sm btn-primary"
            data-testid="switch-event"
            onClick={() => {
              const url = new URL(window.location.href)
              url.searchParams.set('event', spotlight.slug)
              window.location.href = url.toString()
            }}
          >
            {t('切换到这场活动')}
          </button>
        </div>
      ) : null}

      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">KUL</div>
          <div className="brand-text">
            <div className="brand-title">{consoleEvent}</div>
            <div className="brand-sub">
              {state.settings.eventDate} ·{' '}
              {lang === 'en' && state.settings.venueEn ? state.settings.venueEn : state.settings.venue}
              {state.demo ? <span className="demo-flag">{t('演示数据')}</span> : null}
              {sandboxSlug ? <span className="demo-flag env-flag">{t('预览环境 · 数据会清空')}</span> : null}
              {consoleEvent && spotlight.slug && spotlight.slug !== resolveEventSlug() ? (
                <span className="demo-flag" title={t('这是后台正在管理的活动')}>
                  {tv('控制台：{x}', { x: consoleEvent })}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div className="topbar-right">
          {sync === 'saving' ? <span className="sync-chip">{t('保存中…')}</span> : null}
          {sync === 'error' ? <span className="sync-chip sync-error">{t('同步失败')}</span> : null}
          {sync === 'conflict' ? (
            <span className="sync-chip sync-error" title={t('别人刚改过数据，你的这次操作没有保存')}>
              {t('已被他人更新，请重试')}
            </span>
          ) : null}
          <select
            className="role-select event-select"
            data-testid="event-select"
            value={resolveEventSlug()}
            onChange={(e) => {
              const url = new URL(window.location.href)
              url.searchParams.set('event', e.target.value)
              if (activeTab !== 'home') url.searchParams.set('tab', activeTab)
              window.location.href = url.toString()
            }}
            title={t('切换活动')}
          >
            {(allEvents.length > 0
              ? allEvents.map((event) => {
                  // 服务端没给英文名时，用快照里同 slug 的 titleEn 兜底
                  const local = state.events.find((item) => item.slug === event.slug)
                  const english =
                    event.nameEn || (local && local.titleEn) || KNOWN_EVENT_EN[event.slug] || ''
                  return {
                    slug: event.slug,
                    label: `${(lang === 'en' && english) || event.name} · ${event.date}`,
                  }
                })
              : state.events.map((event) => ({
                  slug: event.slug,
                  label: `${lang === 'en' && event.titleEn ? event.titleEn : event.title} · ${event.date}`,
                }))
            ).map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.label.slice(0, 40)}
              </option>
            ))}
          </select>
          <select
            className="role-select lang-select"
            data-testid="lang-select"
            value={lang}
            onChange={(e) => setLang(e.target.value as Lang)}
            title="Language / 语言"
          >
            <option value="zh">中文</option>
            <option value="en">EN</option>
          </select>
          <select
            className="role-select"
            data-testid="role-select"
            value={role}
            onChange={async (e) => {
              const next = e.target.value as typeof role
              // 演示版：切到管理者要口令，避免任何人打开链接就能改数据
              if (next === 'admin' && needsPasscode() && !getPasscode()) {
                setPassOpen(true)
                setPassInput('')
                setPassError('')
                return
              }
              setRole(next)
              setTab('home')
            }}
            title={t('切换视角（演示用）')}
          >
            {ROLES.map((item) => (
              <option key={item} value={item}>
                {tv('视角：{x}', { x: t(ROLE_LABEL[item]) })}
              </option>
            ))}
          </select>
          <div className="countdown">
            <span className="countdown-num">{days >= 0 ? days : 0}</span>
            <span className="countdown-label">{t('天后开场')}</span>
          </div>
        </div>
      </header>

      <nav className="tabs" role="tablist">
        {allowed.map((item) => (
          <button
            key={item.id}
            role="tab"
            aria-selected={activeTab === item.id}
            className={'tab' + (activeTab === item.id ? ' active' : '')}
            onClick={() => go(item.id)}
          >
            <span className="tab-icon">{item.icon}</span>
            {t(item.label)}
          </button>
        ))}
      </nav>

      <main className="main">
        {!ready ? (
          <div className="loading-shell">
            <div className="skeleton skeleton-lg" />
            <div className="skeleton-row">
              <div className="skeleton" />
              <div className="skeleton" />
              <div className="skeleton" />
            </div>
          </div>
        ) : (
          <>
            {activeTab === 'home' && <Dashboard go={go} />}
            {activeTab === 'events' && <Events go={go} allEvents={allEvents} />}
            {activeTab === 'register' && <Register go={go} />}
            {activeTab === 'wall' && <Wall />}
            {activeTab === 'cards' && <Cards go={go} />}
            {activeTab === 'needs' && <Needs />}
            {activeTab === 'stats' && <Stats />}
            {activeTab === 'feedback' && <Feedback />}
            {activeTab === 'checkin' && <CheckIn />}
            {activeTab === 'seating' && <Seating />}
            {activeTab === 'ledger' && <Ledger />}
            {activeTab === 'admin' && <Admin />}
          </>
        )}
      </main>

      <Modal
        open={passOpen}
        onClose={() => {
          setPassOpen(false)
          setRole('member')
        }}
        title={t('管理员口令')}
      >
        <div className="stack">
          <p className="muted small">
            {t('演示版给管理者加了道门。口令是公开的：')}<b>kuleuven</b>{t('（正式上线时由校友会换掉）')}
          </p>
          <input
            className="input"
            data-testid="admin-passcode"
            autoFocus
            value={passInput}
            onChange={(event) => setPassInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return
              void submitPasscode()
            }}
            placeholder={t('输入口令')}
          />
          {passError ? <div className="notice notice-warn">{passError}</div> : null}
          <div className="btn-row">
            <button className="btn btn-primary" data-testid="admin-passcode-ok" onClick={() => void submitPasscode()}>
              {t('进入管理者视角')}
            </button>
            <button
              className="btn btn-ghost"
              onClick={() => {
                setPassOpen(false)
                setRole('member')
              }}
            >
              {t('算了，以校友身份看看')}
            </button>
          </div>
        </div>
      </Modal>

      <footer className="footer">
        {t('鲁汶大学上海校友会 · 活动操作台 v0.2 · 数据存于本机浏览器或你自己的数据库，不会上传第三方')}
      </footer>
    </div>
  )
}
