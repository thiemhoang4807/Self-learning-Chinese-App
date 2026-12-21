import { useState } from 'react'
import { Check, ChevronRight, Pencil, Target, Trophy, Zap } from 'lucide-react'
import { Link } from 'react-router-dom'
import { blank, journal, saveJournal, xp } from '../lib/activity'
import { useJournal } from '../hooks/useJournal'
import { Modal } from './Modal'
import { Button, Panel } from './ui'

export function Goals() {
  const { goal, today, week, key, days, day } = useJournal()
  const [editing, setEditing] = useState(false)
  const complete = today >= goal
  const missions = [
    { label: 'Ôn 8 thẻ từ', to: '/hoc?size=8&mode=flashcard', done: day.cards >= 8, value: day.cards, target: 8 },
    { label: 'Viết 1 chữ Hán', to: '/luyen-viet', done: day.writing > 0, value: day.writing, target: 1 },
  ]
  return <Panel className="goals">
    <div className="split"><h2>Mục tiêu hôm nay</h2>
      <Button variant="quiet" className="icon-button" aria-label="Chỉnh mục tiêu" onClick={() => setEditing(true)}><Pencil size={17} /></Button>
    </div>
    <div className="goal-main">
      <div className="goal-ring" style={{ background: 'conic-gradient(var(--primary) ' + Math.min(100,today/goal*100) + '%, var(--track) 0)' }}>
        <div><Zap size={21} color="#eca417" fill="#ffca24" /><strong>{today}</strong><span>/ {goal} XP</span></div>
      </div>
      <div>
        <b>{complete ? 'Đạt mục tiêu rồi!' : today ? 'Bạn đang làm tốt!' : 'Khởi động thôi!'}</b>
        <p>{complete ? 'Nghỉ một chút nhé. Hẹn bạn ngày mai!' : 'Còn ' + (goal-today) + ' XP để hoàn thành mục tiêu.'}</p>
      </div>
    </div>
    <div className="mission-list">{missions.map(m => <Link key={m.label} to={m.to} className={m.done ? 'finished' : ''}>
      <i>{m.done && <Check size={14} />}</i><span>{m.label}</span><small>{Math.min(m.value,m.target)}/{m.target}</small><ChevronRight size={16} />
    </Link>)}</div>
    <div className="week" aria-label="Lịch học tuần này">{week.map((day, i) => {
      const value = xp(days[day] ?? blank())
      return <div key={day} className={day === key ? 'current' : ''} title={day + ' · ' + value + ' XP'}>
        {i < 6 ? 'T' + (i+2) : 'CN'}<span className={value ? 'earned' : ''}>{value >= goal ? <Trophy size={16} /> : value ? <Check size={18} /> : Number(day.slice(-2))}</span>
      </div>
    })}</div>
    {editing && <Modal title="Chọn mục tiêu mỗi ngày" busy={false} onClose={() => setEditing(false)}>
      <p>Mỗi thẻ ôn được 5 XP, mỗi chữ viết được 10 XP. Nghe hết một thẻ được 2 XP, ghép đủ 5 cặp được 15 XP.</p>
      <div className="actions">{[10,25,50,100].map(n => <Button key={n} aria-pressed={goal === n} onClick={() => {
        saveJournal({ ...journal(), goal: n }); setEditing(false)
      }}><Target size={17} />{n} XP</Button>)}</div>
    </Modal>}
  </Panel>
}

export function Milestones() {
  const { total, level, days, characters, best } = useJournal()
  const studied = Object.keys(days).length
  const awards = [
    ['Bước đầu',studied,1,'ngày học'], ['Bút lông',Object.keys(characters).length,10,'chữ khác nhau'],
    ['Đôi mắt tinh',best,5,'cặp đúng liên tiếp'], ['Đều đặn',studied,7,'ngày học'],
  ] as const
  return <Panel>
    <div className="split"><h2>Cấp {level} · {total.toLocaleString('vi-VN')} XP</h2><span>{200-total%200} XP để lên cấp</span></div>
    <progress value={total%200} max={200} aria-label="Điểm trong cấp hiện tại" />
    <div className="awards">{awards.map(([label,value,limit,unit]) => <div key={label} className={value >= limit ? 'unlocked' : ''}>
      <Trophy size={24} /><strong>{label}</strong><small>{value}/{limit} {unit}</small>
    </div>)}</div>
    <p className="small muted">Điểm, huy hiệu và lịch luyện viết được lưu trên trình duyệt này. Học lại sau khi nghỉ vẫn giữ nguyên điểm.</p>
  </Panel>
}