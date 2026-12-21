import { useEffect, useState } from 'react'
import { LockKeyhole, Sparkles } from 'lucide-react'
import { tutor, tutorActive } from '../lib/tutor'
import { errorMessage } from '../lib/api'
import { Button, ErrorNotice } from './ui'

export function Tutor() {
  const [enabled,setEnabled]=useState(tutorActive)
  const [code,setCode]=useState('')
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  async function send(action:string) {
    setError('')
    setBusy(true)
    try {
      const result=await tutor<{enabled:boolean}>(action, action==='login' ? code : undefined)
      setEnabled(result.enabled)
      if (action !== 'status') setCode('')
    } catch(cause) { setError(errorMessage(cause)) }
    finally { setBusy(false) }
  }
  useEffect(()=>{ void send('status') },[])
  return <section className="page-stack">
    <div className="section-heading"><Sparkles size={20} /><h3>Gia sư Gemini</h3></div>
    <p>{enabled ? 'Đã mở khóa trên trình duyệt này. Khi bạn dùng AI, bài làm hoặc tài liệu đã chọn sẽ được gửi đến Gemini để xử lý.' :
      'Mở khóa để chấm bài, tạo ví dụ và đọc tài liệu với AI. Các bài học khác vẫn dùng được khi chưa mở khóa.'}</p>
    {enabled ? <Button disabled={busy} onClick={()=>void send('logout')}><LockKeyhole size={16} />Khóa lại</Button> :
      <form className="form-grid" onSubmit={e=>{e.preventDefault();void send('login')}}>
        <label>Mã truy cập riêng<input type="password" autoComplete="off" value={code} onChange={e=>setCode(e.target.value)} placeholder="Mã của chủ trang" /></label>
        <Button variant="primary" type="submit" disabled={!code.trim() || busy}>Mở khóa Gemini</Button>
      </form>}
    <ErrorNotice message={error} />
  </section>
}