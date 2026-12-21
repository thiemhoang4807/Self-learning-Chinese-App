import { PracticeNav } from '../components/PracticeNav'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Trophy, RotateCcw } from 'lucide-react'
import { Button, ErrorNotice, Loading, Panel } from '../components/ui'
import { useResource } from '../hooks/useResource'
import { record } from '../lib/activity'
import type { PageResult, Word } from '../types'

function shuffled<T>(items: T[]) {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random()*(i+1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}
export function Match() {
  const [level, setLevel] = useState(1)
  const data = useResource<PageResult<Word>>('/vault/words?limit=100&level='+level)
  const [round, setRound] = useState(0)
  return <div className="page-stack">
    <PracticeNav title="Ghép đôi" description="Chọn một từ bên trái rồi tìm nghĩa của nó ở bên phải." />
    <div className="actions">{[1,2,3,4,5].map(n=><Button key={n} aria-pressed={level===n} onClick={()=>setLevel(n)}>HSK {n}</Button>)}</div>
    {data.loading && <Loading />}
    <ErrorNotice message={data.error} retry={data.reload} />
    {data.data && <Board key={level + '-' + round} words={data.data.items} next={() => setRound(r => r+1)} />}
  </div>
}

function Board({ words, next }: { words: Word[]; next: () => void }) {
  const [cards] = useState(() => shuffled([...new Map(words.filter(w => w.meaning_vi && w.status !== 'ignored')
    .map(w => [w.meaning_vi,w])).values()]).slice(0,5))
  const [choices] = useState(() => shuffled(cards))
  const [found, setFound] = useState<number[]>([])
  const [selected, select] = useState<Word>()
  const [hint, setHint] = useState(false)
  const [miss, setMiss] = useState<number>()
  const [mistakes, setMistakes] = useState(0)
  const [combo, setCombo] = useState(0)
  const [best, setBest] = useState(0)
  if (cards.length < 5) return <Panel>Cấp độ này cần thêm từ có nghĩa tiếng Việt. Chọn cấp khác hoặc bổ sung từ trong từ điển.</Panel>
  function guess(word: Word) {
    if (!selected || found.includes(word.id)) return
    if (selected.id !== word.id) {
      setMiss(word.id)
      setMistakes(n => n+1)
      setCombo(0)
      return
    }
    setHint(false)
    setFound(ids => [...ids, word.id])
    setMiss(undefined)
    select(undefined)
    setCombo(combo+1)
    const high = Math.max(combo+1,best)
    setBest(high)
    if (found.length === 4) record('pairs', undefined, high)
  }
  if (found.length === 5) return <Panel className="session-done">
    <Trophy color="#eca417" size={48} /><h2>Ghép đủ 5 cặp · +15 XP</h2>
    <p>{mistakes ? 'Đúng liên tiếp ' + best + ' cặp. Cùng xem lại một lượt nhé!' : 'Chính xác cả 5 cặp ngay lần đầu!'}</p>
    {cards.map(w => <div key={w.id}><b lang="zh-Hans">{w.simplified}</b> · {w.pinyin} · {w.meaning_vi}</div>)}
    <div className="actions"><Button variant="primary" onClick={next}><RotateCcw size={17} />Chơi tiếp</Button><Link className="button" to="/">Về hôm nay</Link></div>
  </Panel>
  return <Panel>
    <div className="split"><b>{found.length}/5 cặp</b><span>Đúng liên tiếp · {combo}</span></div>
    <progress max="5" value={found.length} aria-label="Số cặp đã ghép" />
    <div className="pair-move">
      <Button variant="quiet" onClick={() => {
        if (!selected) select(cards.find(w => !found.includes(w.id)))
        setHint(v => !v)
      }}>{hint ? 'Ẩn gợi ý' : 'Gợi ý'}</Button>
      <Button onClick={next}><RotateCcw size={16} />Đổi bộ từ</Button>
    </div>
    {hint && selected && <p className="hint-line" role="status">{selected.simplified} · {selected.pinyin} · {selected.meaning_vi}</p>}
    <div className="match-board">
      <div>{cards.map(w => <Button key={w.id} aria-pressed={w === selected} disabled={found.includes(w.id)}
        onClick={() => { select(w === selected ? undefined : w); setHint(false); setMiss(undefined) }}>
        {found.includes(w.id) && <Check size={18} />}<span lang="zh-Hans">{w.simplified}</span></Button>)}</div>
      <div>{choices.map(w => <Button key={w.id} variant={miss === w.id ? 'danger' : 'secondary'} disabled={!selected || found.includes(w.id)}
        onClick={() => guess(w)}>{found.includes(w.id) && <Check size={18} />}{w.meaning_vi}</Button>)}</div>
    </div>
    <p role="status">{miss ? 'Thử nghĩa khác nhé. Gợi ý phát âm · ' + selected?.pinyin : selected ? 'Chọn nghĩa của ' + selected.simplified : combo ? 'Đúng rồi! Chọn từ tiếp theo.' : 'Chọn một từ để bắt đầu.'}</p>
  </Panel>
}