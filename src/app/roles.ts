/**
 * 本地角色切换（演示用）。
 * 真实部署时应由后端会话决定角色，这里只是让评审能一键体验不同视角。
 */
import { useSyncExternalStore } from 'react'
import { ROLE_TABS, isOrganizer, type Role, type TabId } from '../domain/config'

const KEY = 'leuven-role'
const listeners = new Set<() => void>()

/** 旧角色迁移：组织者并入 admin，观望中并入 observer */
const LEGACY: Record<string, Role> = {
  president: 'admin',
  it: 'admin',
  finance: 'admin',
  lurker: 'observer',
}

function readRole(): Role {
  try {
    const stored = localStorage.getItem(KEY)
    if (stored && stored in LEGACY) return LEGACY[stored]
    if (stored && stored in ROLE_TABS) return stored as Role
  } catch {
    /* ignore */
  }
  return 'member'
}

let role: Role = typeof localStorage === 'undefined' ? 'admin' : readRole()

export function getRole(): Role {
  return role
}

export function setRole(next: Role): void {
  role = next
  try {
    localStorage.setItem(KEY, next)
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

export function useRole(): Role {
  return useSyncExternalStore(subscribe, getRole, getRole)
}

export function canAccess(current: Role, tab: TabId): boolean {
  return ROLE_TABS[current].includes(tab)
}

export { isOrganizer }
