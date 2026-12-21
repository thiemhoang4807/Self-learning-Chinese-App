import { useState } from 'react'
import { Sparkles } from 'lucide-react'
import { updateKnowledge } from '../lib/library'
import { browserEdition, tutor, tutorActive } from '../lib/tutor'
import { errorMessage } from '../lib/api'
import type { Word } from '../types'
import { Button, ErrorNotice } from './ui'

type Gloss = Pick<Word,'meaning_vi' | 'mnemonic_vi' | 'usage_note_vi'>
export function Lookup({ id, word, saved }: { id:number; word:string; saved:(word:Word)=>void }) {
  const [draft,setDraft]=useState<Gloss>()
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  if (!browserEdition || !tutorActive()) return null
  async function lookup() {
    setBusy(true)
    setError('')
    try {
      if (!draft) setDraft(await tutor<Gloss>('lookup',{word}))
      else saved(await updateKnowledge('word',id,draft))
    } catch(cause) { setError(errorMessage(cause)) }
    finally { setBusy(false) }
  }
  return <div className="page-stack">
    {draft && <div><b>{draft.meaning_vi}</b><p>{draft.usage_note_vi}</p><p>{draft.mnemonic_vi}</p></div>}
    <Button disabled={busy} onClick={()=>void lookup()}><Sparkles size={16} />{busy ? 'Đang xử lý…' : draft ? 'Lưu nghĩa vào từ điển' : 'Tra nghĩa với Gemini'}</Button>
    <ErrorNotice message={error} />
  </div>
}