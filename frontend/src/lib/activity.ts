import { changedLocally, scoped } from './profile'

export type Activity = 'cards' | 'writing' | 'listening' | 'pairs'
export const points = { cards: 5, writing: 10, listening: 2, pairs: 15 }
export type Day = Record<Activity, number>
export const blank = (): Day => ({ cards: 0, writing: 0, listening: 0, pairs: 0 })
export const xp = (day: Day) => Object.entries(points).reduce((n, [type, value]) => n + day[type as Activity] * value, 0)
export interface Journal {
  goal: number
  days: Record<string, Day>
  characters: Record<string, number>
  best: number
}
export const emptyJournal = (): Journal => ({ goal: 50, days: {}, characters: {}, best: 0 })
export function dateKey(date: Date) {
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-')
}
export function weekOf(date: Date) {
  const monday = new Date(date)
  monday.setDate(date.getDate() - (date.getDay() + 6) % 7)
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(monday)
    day.setDate(monday.getDate() + i)
    return dateKey(day)
  })
}
export function earn(state: Journal, date: Date, type: Activity, character?: string, combo = 0): Journal {
  const key = dateKey(date)
  const day = state.days[key] ?? blank()
  return { ...state, days: { ...state.days, [key]: { ...day, [type]: day[type]+1 } },
    characters: character && type === 'writing'
      ? { ...state.characters, [character]: (state.characters[character] || 0) + 1 } : state.characters,
    best: Math.max(state.best, combo) }
}
export function summarize(state: Journal, date: Date) {
  const key = dateKey(date)
  const day = state.days[key] ?? blank()
  const cursor = new Date(date)
  if (!xp(day)) cursor.setDate(cursor.getDate() - 1)
  let streak = 0
  while (state.days[dateKey(cursor)] && xp(state.days[dateKey(cursor)])) {
    streak++
    cursor.setDate(cursor.getDate()-1)
  }
  const total = Object.values(state.days).reduce((n, d) => n + xp(d), 0)
  return { day, today: xp(day), streak, total, key, week: weekOf(date), level: Math.floor(total/200) + 1 }
}

export const journalKey = scoped('hoc-trung.activity.1')
const changed = 'hoc-trung:activity'
let memory: Journal | undefined
export function journal() {
  if (memory) return memory
  try {
    const raw = localStorage.getItem(journalKey)
    if (raw) return JSON.parse(raw) as Journal
  } catch { /* Allow ephemeral sessions when storage is disabled. */ }
  return emptyJournal()
}
export function saveJournal(state: Journal) {
  try {
    localStorage.setItem(journalKey, JSON.stringify(state))
    memory = undefined
  } catch { memory = state }
  changedLocally()
  window.dispatchEvent(new Event(changed))
}
export function record(type: Activity, character?: string, combo?: number) {
  saveJournal(earn(journal(), new Date(), type, character, combo))
}
export function observe(update: () => void) {
  const timer = setInterval(update, 60000)
  window.addEventListener(changed, update)
  window.addEventListener('storage', update)
  window.addEventListener('focus', update)
  return () => {
    clearInterval(timer)
    window.removeEventListener(changed, update)
    window.removeEventListener('storage', update)
    window.removeEventListener('focus', update)
  }
}