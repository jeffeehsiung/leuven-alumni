import { useMemo, useState } from 'react'
import { useApp } from './app/store'
import Dashboard from './pages/Dashboard'
import Register from './pages/Register'
import Wall from './pages/Wall'
import Needs from './pages/Needs'
import Feedback from './pages/Feedback'
import Cards from './pages/Cards'
import CheckIn from './pages/CheckIn'
import Seating from './pages/Seating'
import Admin from './pages/Admin'

const TABS = [
  { id: 'home', label: '概览', icon: '◎' },
  { id: 'register', label: '报名', icon: '＋' },
  { id: 'wall', label: '名帖墙', icon: '▦' },
  { id: 'cards', label: '电子名片', icon: '▤' },
  { id: 'needs', label: '需求墙', icon: '≡' },
  { id: 'feedback', label: '建议区', icon: '✎' },
  { id: 'checkin', label: '现场签到', icon: '✓' },
  { id: 'seating', label: '换桌分组', icon: '⇄' },
  { id: 'admin', label: '后台', icon: '⚙' },
]

function daysUntil(dateStr: string): number {
  const target = new Date(dateStr + 'T09:00:00')
  const now = new Date()
  return Math.ceil((target.getTime() - now.getTime()) / 86400000)
}

export default function App() {
  const [tab, setTab] = useState('home')
  const state = useApp()
  const days = useMemo(() => daysUntil(state.settings.eventDate), [state.settings.eventDate])

  const go = (id: string) => {
    setTab(id)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">KUL</div>
          <div>
            <div className="brand-title">{state.settings.eventName}</div>
            <div className="brand-sub">
              {state.settings.eventDate} · {state.settings.venue}
              {state.demo ? <span className="demo-flag">演示数据</span> : null}
            </div>
          </div>
        </div>
        <div className="countdown">
          <span className="countdown-num">{days >= 0 ? days : 0}</span>
          <span className="countdown-label">天后开场</span>
        </div>
      </header>

      <nav className="tabs" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            className={'tab' + (tab === t.id ? ' active' : '')}
            onClick={() => go(t.id)}
          >
            <span className="tab-icon">{t.icon}</span>
            {t.label}
          </button>
        ))}
      </nav>

      <main className="main">
        {tab === 'home' && <Dashboard go={go} />}
        {tab === 'register' && <Register go={go} />}
        {tab === 'wall' && <Wall />}
        {tab === 'cards' && <Cards />}
        {tab === 'needs' && <Needs />}
        {tab === 'feedback' && <Feedback />}
        {tab === 'checkin' && <CheckIn />}
        {tab === 'seating' && <Seating />}
        {tab === 'admin' && <Admin />}
      </main>

      <footer className="footer">
        鲁汶大学上海校友会 · 活动操作台 v0.1 · 所有数据仅存于本机浏览器，不会上传
      </footer>
    </div>
  )
}
