import { del, set } from 'idb-keyval'
import { emptyJournal, journal, journalKey } from '../lib/activity'
import { accountKey, dataChanged, learner, practiceKey, scoped } from '../lib/profile'
import { backupSchema, emptyStore, format, read } from './storage'

type Snapshot = Awaited<ReturnType<typeof capture>>
type Cloud = { name: string, version: number, snapshot?: Snapshot }
type State = 'guest' | 'pending' | 'saving' | 'saved' | 'offline' | 'conflict' | 'expired'
let state: State = learner ? 'pending' : 'guest'
let message = ''
const listeners = new Set<() => void>()
const revision = 'study-version'
const dirty = 'study-dirty'
const localVersion = (name = learner) => Number(localStorage.getItem(scoped(revision, name)))
const pending = (name = learner) => localStorage.getItem(scoped(dirty, name))
export const current = () => state
export const reason = () => message
export function subscribe(notify: () => void) {
  listeners.add(notify)
  return () => { listeners.delete(notify) }
}
function status(next: State, hint = '') {
  state = next
  message = hint
  listeners.forEach(f => f())
}

async function capture(blank = false) {
  return { format, data: blank ? emptyStore() : await read(), journal: blank ? emptyJournal() : journal(),
    sessions: blank ? '' : localStorage.getItem(scoped(practiceKey)) || '' }
}

class CloudError extends Error {
  constructor(public code: number, message: string) { super(message) }
}
async function request(action: string, fields: Record<string, unknown> = {}): Promise<Cloud> {
  const body = JSON.stringify({ action, name: learner, ...fields })
  if (new Blob([body]).size > 3550000) throw Error('Dữ liệu vượt 3,5 MB. Hãy tải bản sao lưu trên trang Tiến độ.')
  const response = await fetch('/api/account', { method: 'POST', headers: {
    'Content-Type': 'application/json', 'X-Study-Client': '1',
  }, body, cache: 'no-store', signal: AbortSignal.timeout(20000),
    keepalive: action === 'save' && new Blob([body]).size < 60000 })
    .catch(() => { throw Error('Chưa kết nối được máy chủ. Dữ liệu trên máy vẫn được giữ.') })
  const result = await response.json().catch(() => null)
  if (!response.ok || !result) throw new CloudError(response.status, result?.detail || 'Chưa thể đồng bộ. Hãy thử lại sau.')
  return result
}

async function install({ name, snapshot, version }: Cloud) {
  if (!snapshot) return
  const parsed = backupSchema.safeParse(snapshot)
  if (!parsed.success) throw Error('Không đọc được bản lưu. Vẫn giữ dữ liệu trên thiết bị này.')
  await set(scoped(format, name), parsed.data.data)
  localStorage.setItem(scoped('hoc-trung.activity.1', name), JSON.stringify(parsed.data.journal))
  localStorage.setItem(scoped(practiceKey, name), snapshot.sessions || '')
  localStorage.setItem(scoped(revision, name), String(version))
  localStorage.removeItem(scoped(dirty, name))
}

export async function authenticate(name: string, password: string, register: boolean, copy: boolean) {
  const result = await request(register ? 'register' : 'login', {
    name, password, ...(register ? { snapshot: await capture(!copy) } : {}),
  })
  // Unsent offline progress takes priority until the learner resolves any conflict.
  if (!pending(result.name) || register) await install(result)
  localStorage.setItem(accountKey, result.name)
  location.reload()
}

let saving: Promise<void> | undefined
let timer: number
function failed(error: unknown) {
  const code = error instanceof CloudError ? error.code : 0
  status(code === 409 ? 'conflict' : code === 401 ? 'expired' : 'offline',
    error instanceof Error ? error.message : 'Chưa đồng bộ được.')
}
async function push() {
  status('saving')
  try {
    while (pending()) {
      const stamp = pending()
      const version = localVersion()
      const snapshot = await capture()
      const result = await request('save', { version, snapshot })
      localStorage.setItem(scoped(revision), String(result.version))
      if (pending() === stamp) localStorage.removeItem(scoped(dirty))
    }
    status('saved')
  } catch (error) { failed(error) }
}
export async function flush() {
  clearTimeout(timer)
  if (!learner || state === 'conflict' || state === 'expired') return
  if (!saving && pending()) {
    const run = async () => navigator.locks ? navigator.locks.request(scoped('study-upload'), push) : push()
    saving = run().finally(() => { saving = undefined })
  }
  await saving
}
function schedule() {
  if (state === 'expired' || state === 'conflict' || saving) return
  status('pending')
  clearTimeout(timer)
  timer = window.setTimeout(() => void flush(), 1250)
}

export async function refresh(initial = false) {
  if (pending()) return flush()
  try {
    // Request a full snapshot at boot in case the OS evicted IndexedDB.
    const cloud = await request('load', { version: initial ? undefined : localVersion() })
    if (pending()) return
    if (cloud.snapshot) {
      await install(cloud)
      if (!initial) location.reload()
    }
    status('saved')
  } catch (error) { failed(error) }
}

export async function resolveConflict(useCloud: boolean) {
  const cloud = await request('load')
  if (!cloud.snapshot) throw Error('Không tải được bản lưu.')
  // Keep an independent downloadable copy of the version that would be replaced.
  const backup = useCloud ? await capture() : cloud.snapshot
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: 'application/json' }))
  link.download = 'hoc-trung-' + (useCloud ? 'thiet-bi' : 'dam-may') + '-' + Date.now() + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1500)
  if (useCloud) {
    await install(cloud)
    location.reload()
  } else {
    localStorage.setItem(scoped(revision), String(cloud.version))
    status('pending')
    await flush()
  }
}

export async function logout() {
  await flush()
  if (pending()) throw Error('Vẫn còn thay đổi chưa đồng bộ. Đồng bộ trước khi đăng xuất để giữ tiến độ.')
  try { await request('logout') } catch (e) {
    if (!(e instanceof CloudError) || e.code !== 401) throw e
  }
  localStorage.removeItem(accountKey)
  sessionStorage.removeItem(scoped('study-story'))
  sessionStorage.removeItem(scoped('study-reading'))
  await del(scoped(format))
  for (const key of [journalKey, scoped(practiceKey), scoped(revision), scoped('mandarin-study.preferences'), scoped('hoc-trung.tutor')]) {
    localStorage.removeItem(key)
  }
  location.replace('/')
}

export async function startSync() {
  window.addEventListener('storage', e => {
    if (e.key === accountKey && e.newValue !== learner) location.reload()
    if (learner && e.key === scoped(dirty) && !e.newValue) status('saved')
  })
  if (!learner) return
  await refresh(true)
  if (state === 'expired') {
    // A cached name alone must not select a signed-out learner's profile.
    localStorage.removeItem(accountKey)
    location.replace('/')
    return
  }
  window.addEventListener(dataChanged, schedule)
  window.addEventListener('online', () => { void refresh() })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void flush()
    else if (pending()) void flush()
  })
  window.addEventListener('pagehide', () => void flush())
}
