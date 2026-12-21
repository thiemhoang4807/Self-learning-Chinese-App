import { useEffect, useState } from 'react'
import { journal, observe, summarize } from '../lib/activity'

function snapshot() {
  const state = journal()
  const date = new Date()
  return { ...state, ...summarize(state, date), date }
}
export function useJournal() {
  const [status, setStatus] = useState(snapshot)
  useEffect(() => {
    const update = () => setStatus(snapshot())
    update()
    return observe(update)
  }, [])
  return status
}