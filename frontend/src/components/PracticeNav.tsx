import { useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { ArrowRight, BookText, Gamepad2, Headphones, LayoutGrid, Pause, Play, Shuffle } from 'lucide-react'
import { modes, paused, stats } from '../lib/practice'
import { withQuery } from '../lib/api'
import { Button } from './ui'
import { Modal } from './Modal'

export const drills = [
  ['Thẻ ghi nhớ','Nhìn chữ, nhớ nghĩa','flashcard'],
  ['Luyện viết','Từng nét chữ Hán','writing'],
  ['Luyện nghe','Nghe và gõ lại','listening'],
  ['Điền từ','Chọn từ còn thiếu','cloze'],
  ['Xếp câu','Sắp xếp đúng thứ tự','reorder'],
  ['Luyện dịch','Từ Việt sang Trung','reverse'],
] as const
export function drillLink(mode: string, params = new URLSearchParams()) {
  if (mode === 'writing') return '/luyen-viet'
  return withQuery('/hoc', { mode, size: params.get('size') || (mode === 'flashcard' ? 10 : 8),
    source_id: ['flashcard','cloze','listening','mixed'].includes(mode) ? params.get('source_id') : null,
    hsk_level: params.get('hsk_level') })
}
export function Art({ index }: { index: number }) {
  return <div className="art-icon" aria-hidden="true" style={{ backgroundPosition: (index%3)*50 + '% ' + (index<3 ? 0 : 100) + '%' }} />
}

export function Resume({ all = false }: { all?: boolean }) {
  const { pathname, search } = useLocation()
  const rows = paused().filter(row => row.path !== pathname + search)
  if (!rows.length) return null
  return <div className="resume-list">{rows.slice(0, all ? rows.length : 1).map(row => {
    const { done, skipped } = stats(row)
    return <Link key={row.path} to={row.path} className="resume">
      <Play size={18} fill="currentColor" />
      <div><b>Học tiếp · {row.title}</b><span>Đã ôn {done}/{row.cards.length}{skipped ? ' · Bỏ qua ' + skipped : ''}</span></div>
      <ArrowRight size={19} />
    </Link>
  })}</div>
}

export function PracticeNav({ title, description, pause = false, disabled = false, onOpen }: {
  title: string, description?: string, pause?: boolean, disabled?: boolean, onOpen?: () => void
}) {
  const [open, setOpen] = useState(false)
  const [params] = useSearchParams()
  const { pathname } = useLocation()
  const active = pathname === '/hoc' ? params.get('mode') || 'mixed' : pathname === '/luyen-viet' ? 'writing' : ''
  const mixed = drillLink('mixed', params)
  return <>
    <header className="practice-nav">
      <div><h1>{title}</h1>{description && <p>{description}</p>}</div>
      <div className="practice-switch">
        <Button disabled={disabled} onClick={() => { onOpen?.(); setOpen(true) }}><LayoutGrid size={17} />Đổi bài</Button>
        {pause && !disabled && <Link aria-label="Tạm dừng và về trang chủ" title="Lưu và về trang chủ" className="button icon-button" to="/"><Pause size={17} /></Link>}
      </div>
    </header>
    {open && <Modal title="Bạn muốn luyện gì?" onClose={() => setOpen(false)}>
      <div className="page-stack" onClick={event => { if ((event.target as HTMLElement).closest('a')) setOpen(false) }}>
        <Resume all />
        <div className="mode-picker">
          {drills.map(([label,desc,mode], i) =>
            <Link key={mode} className={'activity activity-' + i} to={drillLink(mode,params)} aria-current={active===mode}>
              <Art index={i} /><div><b>{label}</b><p>{active === mode ? 'Đang luyện' : desc}</p></div>
            </Link>)}
          <Link to={mixed}><Shuffle size={18} />{modes.mixed}</Link>
          <Link to="/ghep-doi"><Gamepad2 size={18} />Ghép đôi</Link>
          <Link to="/nghe?size=10"><Headphones size={18} />Nghe tự động</Link>
          <Link to="/luyen-hsk"><BookText size={18} />Luyện HSK</Link>
        </div>
        {pause && <p className="small muted">Đổi bài vẫn giữ vị trí và câu đang làm trong 7 ngày.</p>}
      </div>
    </Modal>}
  </>
}
