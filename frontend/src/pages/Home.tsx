import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Brush, ChevronRight, Gamepad2, Headphones, Play, SlidersHorizontal, Sun, Sparkles } from 'lucide-react'
import { useResource } from '../hooks/useResource'
import { useJournal } from '../hooks/useJournal'
import { withQuery } from '../lib/api'
import { daily, writingUrl } from '../lib/hanzi'
import type { Pace, Source } from '../types'
import { Button, ErrorNotice, Panel, Speaker } from '../components/ui'
import { Modal } from '../components/Modal'
import { Goals } from '../components/Goals'

export function PaceNote({ pace }: { pace: Pace }) {
  if (pace.remaining === 0) return <p>Bạn đã phủ hết vốn từ mục tiêu HSK 1–5.</p>
  const velocity = Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(pace.words_per_day)
  const match = pace.projected_date?.match(/^(\d{4})-(\d{2})/)
  if (!match) return <p>Một vài buổi ôn sẽ giúp bạn thấy nhịp học của mình ở đây.</p>
  return <p>Với nhịp học 7 ngày gần nhất (~{velocity} từ/ngày), dự kiến phủ xong HSK 5 vào tháng {Number(match[2])}/{match[1]}.</p>
}


const drills = [
  ['Thẻ ghi nhớ','Nhìn chữ, nhớ nghĩa','/hoc?mode=flashcard&size=10'],
  ['Luyện viết','Từng nét chữ Hán','/luyen-viet'],
  ['Luyện nghe','Nghe và gõ lại','/hoc?mode=listening&size=8'],
  ['Điền từ','Chọn từ còn thiếu','/hoc?mode=cloze&size=8'],
  ['Xếp câu','Sắp xếp đúng thứ tự','/hoc?mode=reorder&size=8'],
  ['Luyện dịch','Từ Việt sang Trung','/hoc?mode=reverse&size=8'],
]

export function Home() {
  const [options, setOptions] = useState(false)
  const { date, today, goal } = useJournal()
  const [char, sound, meaning] = daily(date)
  const label = date.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long' })
  return <div className="dashboard">
    <section className="welcome">
      <div className="welcome-copy">
        <div className="date-label"><Sun size={19} fill="#ffca38" color="#e9a419" />{label}</div>
        <h1><span lang="zh-Hans">你好</span>, bạn ơi!</h1>
        <p>{today >= goal ? 'Đã đạt mục tiêu. Chơi thêm một ván nhé?' : 'Cùng mình học tiếng Trung một chút nhé!'}</p>
        <div className="actions">
          <Link className="button start" to="/hoc?size=8"><Play size={18} fill="currentColor" />Học nhanh 2 phút</Link>
          <Link className="button lazy" to="/nghe?size=10"><Headphones size={20} />Học lười</Link>
        </div>
      </div>
    </section>
    <div className="home-columns">
      <section className="practice">
        <div className="split"><h2>Góc luyện tập</h2>
          <Button variant="quiet" onClick={() => setOptions(true)}><SlidersHorizontal size={16} />Tùy chỉnh buổi ôn</Button>
        </div>
        <div className="activities">{drills.map(([label, desc, url], i) =>
          <Link key={url} className={'activity activity-' + i} to={url}>
            <div className="art-icon" aria-hidden="true" style={{ backgroundPosition: (i%3)*50 + '% ' + (i<3 ? 0 : 100) + '%' }} />
            <div><h3>{label}</h3><p>{desc}</p></div><ChevronRight size={18} />
          </Link>)}
        </div>
        <Link className="mobile-listen" to="/nghe?size=10"><Headphones size={19} />Học lười · Nghe tự động <ChevronRight size={17} /></Link>
        <Link className="match-invite" to="/ghep-doi">
          <Gamepad2 size={36} /><div><h3>Thử thách ghép đôi</h3><p>Ghép 5 từ với nghĩa tiếng Việt để nhận 15 XP.</p></div>
          <span>Chơi ngay <ArrowRight size={17} /></span>
        </Link>
      </section>
      <aside className="day-stack">
        <Goals />
        <Panel className="daily-glyph">
          <div className="split"><h2><Sparkles size={20} fill="#ffd464" color="#eea81e" />Chữ của ngày</h2><Speaker text={char} /></div>
          <div className="day-word"><span lang="zh-Hans">{char}</span><div><b>{sound}</b><p>{meaning}</p>
            <Link to={writingUrl(char)}><Brush size={16} />Tập viết <ArrowRight size={15} /></Link></div>
          </div>
        </Panel>
      </aside>
    </div>
    {options && <SessionOptions close={() => setOptions(false)} />}
  </div>
}

function SessionOptions({ close }: { close: () => void }) {
  const sources = useResource<Source[]>('/ingestion/sources')
  const [source, setSource] = useState('')
  const [level, setLevel] = useState('')
  const [size, setSize] = useState(10)
  return <Modal title="Tùy chỉnh buổi ôn" busy={false} onClose={close}>
      <div className="page-stack">
        <label>Nguồn tài liệu
          <select value={source} onChange={event => setSource(event.target.value)}>
            <option value="">Mọi nguồn</option>
            {sources.data?.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select>
        </label>
        <label>Cấp độ
          <select value={level} onChange={event => setLevel(event.target.value)}>
            <option value="">Mọi cấp độ</option>
            {[1, 2, 3, 4, 5].map(value => <option key={value} value={value}>HSK {value}</option>)}
          </select>
        </label>
        <label>Số thẻ
          <select value={size} onChange={event => setSize(Number(event.target.value))}>
            {[8, 10, 20, 30].map(value => <option key={value} value={value}>{value} thẻ</option>)}
          </select>
        </label>
        <Link className="button button-primary" to={withQuery('/hoc', { source_id: source, hsk_level: level, size })}>Bắt đầu ôn</Link>
      </div>
      <ErrorNotice message={sources.error} retry={sources.reload} />

    {sources.data?.length === 0 && <Link className="text-link" to="/tai-lieu">Nạp tài liệu để ôn theo nguồn</Link>}
  </Modal>
}