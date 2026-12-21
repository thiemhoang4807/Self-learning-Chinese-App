import type { Card, Rating } from '../types'
import { changedLocally, practiceKey, scoped } from './profile'

export const modes = {
  mixed: 'Ôn tổng hợp', flashcard: 'Thẻ ghi nhớ', listening: 'Nghe và gõ lại',
  cloze: 'Điền từ', reorder: 'Xếp câu', reverse: 'Luyện dịch', confusable: 'Cặp từ dễ nhầm',
}
export type Draft = {
  input: string, tiles: number[], pair: [string,string], submitted: string,
  revealed: boolean, correct: boolean | null,
}
export function clearDraft(): Draft {
  return { input: '', tiles: [], pair: ['', ''], submitted: '', revealed: false, correct: null }
}
export type Mark = Rating | 0 | null // zero is deferred, null is still ahead
export type Round = {
  path: string, title: string, cards: Card[], index: number, marks: Mark[],
  drafts: Record<number, Draft>, updated: number,
}
export function begin(path: string, title: string, cards: Card[]): Round {
  return { path, title, cards, index: 0, marks: cards.map(() => null), drafts: {}, updated: Date.now() }
}

function next(marks: Mark[], index: number) {
  const later = marks.findIndex((v,i) => i > index && v === null)
  if (later !== -1) return later
  const first = marks.indexOf(null)
  return first === -1 ? marks.length : first
}

export function advance(round: Round, rating: Rating | 0): Round {
  const { index } = round
  if (!round.cards[index] || round.marks[index]) return round
  const marks = [...round.marks]
  marks[index] = rating
  const drafts = { ...round.drafts }
  if (rating) delete drafts[index]
  else if (drafts[index]?.revealed) {
    drafts[index] = { ...drafts[index], revealed: false, correct: null, submitted: '' }
  }
  return { ...round, marks, drafts, index: next(marks, index) }
}
export function repeatSkipped(round: Round): Round {
  const marks = round.marks.map(value => value === 0 ? null : value)
  return { ...round, marks, index: next(marks, -1) }
}
export function stats(round: Round) {
  return { done: round.marks.filter(Boolean).length, skipped: round.marks.filter(v => v === 0).length }
}

const key = scoped(practiceKey)
export function paused(): Round[] {
  try {
    const rows: Round[] = JSON.parse(localStorage.getItem(key) || '[]')
    return rows.filter(row => row.path.startsWith('/hoc?') && row.updated > Date.now() - 7 * 86400000 &&
      row.cards.length > 0 && row.cards.length === row.marks.length && row.marks.some(m => !m))
  } catch { return [] }
}
export function remember(path: string, round?: Round) {
  try {
    const rows = paused().filter(row => row.path !== path)
    if (round && round.marks.some(m => !m)) rows.unshift(round)
    const data = JSON.stringify(rows.slice(0, 8))
    if (localStorage.getItem(key) !== data) {
      localStorage.setItem(key, data)
      changedLocally()
    }
    return true
  } catch { return false }
}
