import { useEffect, useId, useRef, useState } from 'react'
import { PracticeNav } from '../components/PracticeNav'
import HanziWriter, { type CharacterJson } from 'hanzi-writer'
import { useSearchParams } from 'react-router-dom'
import { ArrowRight, Brush, Check, ChevronLeft, ChevronRight, Eye, Lightbulb, Pause, Play, RotateCcw, Search, Sparkles } from 'lucide-react'
import { useResource } from '../hooks/useResource'
import { useJournal } from '../hooks/useJournal'
import { record } from '../lib/activity'
import { characters, daily, starters } from '../lib/hanzi'
import { Button, ErrorNotice, Loading, Panel, Speaker } from '../components/ui'
import { CharacterDetails, useExperience } from '../components/Experience'
import type { Character, Word } from '../types'

type Mode = 'watch' | 'trace' | 'memory'
const modes = [['watch','Xem mẫu', Eye], ['trace','Viết theo', Brush], ['memory','Tự viết', Sparkles]] as const
const buckets = new Map<number,Record<string, CharacterJson>>()
async function getData(char: string, signal: AbortSignal) {
  const bucket = char.codePointAt(0)! % 256
  if (!buckets.has(bucket)) {
    const res = await fetch('/strokes-v2/' + bucket + '.json', { signal })
    if (!res.ok) throw Error()
    buckets.set(bucket, await res.json())
  }
  return buckets.get(bucket)![char] ?? null
}

export default function Writing() {
  const [params, setParams] = useSearchParams()
  const { date, characters: written, day } = useJournal()
  const [query,setQuery] = useState('')
  const [error,setError] = useState('')
  const group = characters(params.get('chu') || '')
  const list = group.length > 1 ? group : [...new Set([...group, daily(date)[0], ...characters('一二三人大小中水日月你好吗学习汉字爱心')])]
  const index = Math.min(list.length-1, Math.max(0, Number.parseInt(params.get('i') || '0',10) || 0))
  const char = list[index]
  const [mode,setMode] = useState<Mode>('watch')
  function choose(text: string, i = 0) {
    const group = characters(text)
    if (!group.length) {
      setError('Hãy nhập ít nhất một chữ Hán, ví dụ 你好.')
      return
    }
    setError('')
    setParams({ chu: group.join(''), i: String(i) }, { replace: true })
  }
  const go = (i: number) => choose(list.join(''), i)
  const recent = Object.keys(written).reverse().slice(0,16)
  return <div className="page-stack writing">
    <PracticeNav title="Luyện viết chữ Hán" description={'Hôm nay · ' + day.writing + ' lượt viết'} />
    <div className="studio">
      <Panel className="choose-word">
        <h2>Chọn chữ để viết</h2>
        <form className="find-hanzi" onSubmit={e => {e.preventDefault(); choose(query)}}>
          <input aria-label="Nhập chữ Hán" placeholder="Nhập chữ hoặc từ, ví dụ 你好" maxLength={48}
            value={query} onChange={e => setQuery(e.target.value)} />
          <Button type="submit" variant="primary" aria-label="Tìm chữ"><Search size={19} /></Button>
        </form>
        <ErrorNotice message={error} />
      </Panel>
      <section className="panel desk">
        <div className="modes">{modes.map(([key,title,Icon]) =>
          <button key={key} aria-pressed={mode === key} onClick={() => setMode(key)}><Icon size={17} />{title}</button>)}</div>
        <div className="pair-move ink-step">
          <Button variant="quiet" onClick={() => go((index+list.length-1)%list.length)}><ChevronLeft size={16} />Chữ trước</Button>
          <strong>{index+1}/{list.length}</strong>
          <Button variant="quiet" onClick={() => go((index+1)%list.length)}>Bỏ qua <ChevronRight size={16} /></Button>
        </div>
        <Sheet key={char} char={char} mode={mode} change={setMode} next={() => go((index+1)%list.length)} />
      </section>
      <aside className="page-stack">
        <Panel>

          <div className="split"><b>{group.length > 1 ? 'Bộ chữ của bạn' : 'Chữ gợi ý'}</b>
            {group.length > 1 && <button className="text-link" onClick={() => { setParams({}); setQuery('');setError('') }}>Bộ gợi ý</button>}</div>
          <div className="glyphs">{list.map((c,i) =>
            <button key={c} lang="zh-Hans" aria-pressed={char === c} onClick={() => go(i)}>{c}
              {written[c] && <Check size={12} aria-label="Đã viết" />}</button>)}</div>
          {recent.length > 0 && <><b>Chữ đã luyện · {Object.keys(written).length}</b>
            <div className="glyphs">{recent.map(c => <button key={c} lang="zh-Hans" onClick={() => choose(c)}>{c}</button>)}</div></>}
        </Panel>
        <Info key={char} char={char} />
        <p className="small muted">Dữ liệu từ Make Me a Hanzi và Hanzi Writer · <a className="text-link" href="/strokes-v2/ARPHICPL.TXT">Giấy phép Arphic</a></p>
      </aside>
    </div>
  </div>
}

function Info({char}:{char:string}) {
  const info = useResource<{character: Character; words: Word[]}>('/vault/characters/' + encodeURIComponent(char))
  const entry = starters.find(s => s[0] === char)
  const word = info.data?.words.find(w => w.simplified === char)
  const {showCharacter} = useExperience()
  return <Panel className="ink-details">
    <div className="split"><h2><span lang="zh-Hans">{char}</span> {word?.meaning_vi || entry?.[2] || 'Khám phá chữ'}</h2><Speaker text={char} /></div>
    {info.data && <CharacterDetails character={info.data.character} />}
    {info.error && <ErrorNotice message={info.error} retry={info.reload} />}
    <Button variant="quiet" onClick={() => showCharacter(char)}>Xem các từ có chữ này <ArrowRight size={16} /></Button>
  </Panel>
}

interface SheetProps { char: string; mode: Mode; change: (m: Mode) => void; next: () => void }
function Sheet(props: SheetProps) {
  const [data,setData] = useState<CharacterJson | null>()
  const [retry,setRetry] = useState(0)
  const [error,setError] = useState('')
  const {char,mode} = props
  useEffect(() => {
    const controller = new AbortController()
    setError('')
    getData(char, controller.signal).then(value => {
      if (!controller.signal.aborted) setData(value)
    }).catch(() => {
      if (!controller.signal.aborted) setError('Chưa tải được dữ liệu nét. Hãy kiểm tra mạng.')
    })
    return () => controller.abort()
  },[char,retry])
  if (error) return <ErrorNotice message={error} retry={() => setRetry(r => r+1)} />
  if (data === undefined) return <Loading label="Đang mở vở…" />
  if (!data) return <><p>Chưa có mẫu nét cho chữ {char}. Chọn một chữ khác nhé.</p><Button onClick={props.next}>Chữ tiếp theo</Button></>
  return mode === 'watch' ? <Demo {...props} data={data} /> : <Practice key={mode} {...props} data={data} />
}

function StrokeOrder({data, current, select}: {data: CharacterJson; current: number; select?: (stroke:number)=>void}) {
  return <div className="stroke-order" aria-label="Thứ tự các nét">
    {data.strokes.map((_, i) => <button key={i} type="button" aria-label={'Xem nét ' + (i+1)}
      disabled={!select} aria-current={i === current ? 'step' : undefined} onClick={() => select?.(i)}>
      <svg viewBox="-40 -40 1104 1104" aria-hidden="true"><g transform="translate(0 900) scale(1 -1)">
        {data.strokes.slice(0,i+1).map((path,j) => <path key={j} fill={i === j ? '#fa6240' : 'currentColor'} d={path} />)}
      </g></svg>{i+1}
    </button>)}
  </div>
}

function Demo({data,change,next}:SheetProps & {data: CharacterJson}) {
  const [step,setStep] = useState(0)
  const [run,setRun] = useState(false)
  const [speed,setSpeed] = useState(1)
  const [revision, replay] = useState(0)
  const id = 'stroke-' + useId().replace(/:/g,'')
  const count = data.strokes.length
  const median = data.medians[step]
  // Extend both ends so the round brush enters and exits even the shortest stroke.
  function endpoint(a:number[],b:number[]) {
    const x = a[0]-b[0], y = a[1]-b[1]
    const scale = 116 / (Math.hypot(x,y) || 1)
    return [a[0]+scale*x, a[1]+scale*y]
  }
  const last = median.length-1
  const path = [endpoint(median[0],median[1]),...median,endpoint(median[last],median[last-1])]
  const length = median.slice(1).reduce((sum,[x,y],i) => sum+Math.hypot(x-median[i][0],y-median[i][1]),0)
  const duration = Math.round((360+length*.7)/speed)
  useEffect(() => {
    if (!run) return
    const timer = setTimeout(() => {
      if (step+1 === count) setRun(false)
      else setStep(step+1)
    },duration+320/speed)
    return () => clearTimeout(timer)
  },[run,step,count,speed,duration,revision])
  function go(i: number) {
    setRun(false)
    setStep(i)
    replay(x => x+1)
  }
  return <>
    <div className="sheet-status">
      <b aria-live="polite">Nét {step+1} / {count}</b>
      <label>Tốc độ<select value={speed} onChange={e => setSpeed(Number(e.target.value))}>
        {[.5,1,1.5].map(n => <option key={n} value={n}>{n}×</option>)}
      </select></label>
    </div>
    <div className="paper">
      <svg viewBox="-92 -92 1208 1208" aria-label={'Thứ tự viết nét ' + (step+1)} role="img">
        <g transform="translate(0 900) scale(1 -1)">
          {data.strokes.map((path,i) => <path key={i} d={path} fill={i < step ? '#192c49' : '#dce4ef'} />)}
          <clipPath id={id}><path d={data.strokes[step]} /></clipPath>
          <polyline key={step+'-'+revision+'-'+speed} clipPath={'url(#'+id+')'} fill="none"
            stroke="#245ff0" strokeWidth="224" strokeLinecap="round" strokeLinejoin="round"
            className="stroke-animation" pathLength={1} style={{animationDuration:duration+'ms'}}
            points={path.map(([x,y]) => x+','+y).join(' ')} />
          <circle cx={median[0][0]} cy={median[0][1]} r="19" fill="#ff6441" stroke="white" strokeWidth="6" />
        </g>
      </svg>
    </div>
    <p className="hint"><span className="dot" />Bắt đầu từ chấm cam, đi theo nét xanh.</p>
    <div className="actions controls">
      <Button className="icon-button" aria-label="Nét trước" disabled={!step} onClick={() => go(step-1)}><ChevronLeft /></Button>
      <Button className="icon-button" aria-label="Xem lại nét này" title="Xem lại nét này" onClick={() => go(step)}><RotateCcw size={18} /></Button>
      <Button variant="primary" onClick={() => {
        if (!run) { setStep(0); replay(x => x+1) }
        setRun(!run)
      }}>{run ? <><Pause size={17} />Dừng sau nét</> : <><Play size={17} fill="currentColor" />Xem từ đầu</>}</Button>
      <Button className="icon-button" aria-label="Nét tiếp" disabled={step === count-1} onClick={() => go(step+1)}><ChevronRight /></Button>
    </div>
    <StrokeOrder data={data} current={step} select={go} />
    <div className="actions controls"><Button onClick={() => change('trace')}><Brush size={18} />Viết theo mẫu</Button>
      <Button variant="quiet" onClick={next}>Chữ tiếp <ArrowRight size={17} /></Button></div>
  </>
}

// Hanzi Writer registers document-level release listeners. Reuse a single
// drawing surface across rounds and route changes instead of accumulating them.
let pad: { host: HTMLDivElement; writer: HanziWriter; data: CharacterJson } | undefined
function getPad(data: CharacterJson) {
  if (!pad) {
    const host = document.createElement('div')
    const writer = new HanziWriter(host, {
      width: 320, height: 320, padding: 24, showCharacter: false,
      strokeColor: '#1d365b', drawingColor: '#2563eb', highlightColor: '#ff6a32',
      outlineColor: '#dbe3ef', highlightCompleteColor: '#13a776', strokeFadeDuration: 0,
      charDataLoader: () => pad!.data,
    })
    pad = {host,writer,data}
  }
  pad.data = data
  return pad
}

function Practice({data,char,mode,change,next}: SheetProps & {data: CharacterJson}) {
  const el = useRef<HTMLDivElement>(null)
  const [step,setStep] = useState(0)
  const [mistakes,setMistakes] = useState(0)
  const [wrong,setWrong] = useState(false)
  const [revision,reset] = useState(0)
  const [ready,setReady] = useState(false)
  const done = step === data.strokes.length
  const guided = mode === 'trace'
  useEffect(() => {
    const {host,writer} = getPad(data)
    const node = el.current!
    let active = true
    node.appendChild(host)
    function resize() {
      const width = node.clientWidth
      if (width) writer.updateDimensions({width,height:width,padding:width*0.075})
    }
    const observer = new ResizeObserver(resize)
    observer.observe(node)
    async function start() {
      await writer.setCharacter(char)
      if (!active) return
      resize()
      if (guided) await writer.showOutline({duration:0})
      else await writer.hideOutline({duration:0})
      if (!active) return
      await writer.quiz({
        acceptBackwardsStrokes:false, showHintAfterMisses:guided ? 1 : 3,
        onMistake: result => {
          if (!active) return
          setWrong(true)
          setMistakes(result.totalMistakes)
        },
        onCorrectStroke: result => {
          if (!active) return
          setWrong(false)
          setStep(result.strokeNum+1)
        },
        onComplete: () => { if (active) record('writing',char) },
      })
      if (active) setReady(true)
    }
    void start()
    return () => {
      active = false
      observer.disconnect()
      writer.cancelQuiz()
      host.remove()
    }
  },[char,data,guided,revision])
  function restart() {
    setReady(false)
    setWrong(false)
    setStep(0)
    setMistakes(0)
    reset(r => r+1)
  }
  return <>
    <div className="sheet-status"><b>{done ? 'Hoàn thành' : 'Nét ' + (step+1) + ' / ' + data.strokes.length}</b><span>{mistakes} lần sửa nét</span></div>
    <div className="paper draw">
      <div ref={el} className="pen" />
      {ready && !done && guided && <svg className="guide" viewBox="-90 -90 1204 1204" aria-hidden="true">
        <g transform="translate(0 900) scale(1 -1)">
          <path d={data.strokes[step]} fill="#3374f6" opacity=".35" />
          <circle cx={data.medians[step][0][0]} cy={data.medians[step][0][1]} r="18" fill="#ff6441" stroke="white" strokeWidth="5" />
        </g></svg>}
    </div>
    <p className={'hint' + (wrong ? ' retry' : '')} role="status">{done ? 'Viết đúng cả chữ ' + char + ' rồi! +10 XP'
      : wrong ? 'Thử lại nét này nhé. Chú ý điểm bắt đầu và hướng viết.'
      : guided ? 'Đặt bút ở chấm cam, viết theo nét xanh.' : 'Viết từ trí nhớ. Nhấn Gợi ý nếu bạn quên nét.'}</p>
    <div className="actions controls">
      <Button onClick={restart}><RotateCcw size={17} />Viết lại</Button>
      {done ? <>
        {guided && <Button onClick={() => change('memory')}>Tự viết</Button>}
        <Button variant="primary" onClick={next}>Chữ tiếp <ArrowRight size={17} /></Button>
      </> : <Button variant="primary" disabled={!ready} onClick={() => void pad?.writer.highlightStroke(step)}><Lightbulb size={17} />Gợi ý nét {step+1}</Button>}
    </div>
    {(guided || done) && <StrokeOrder data={data} current={step} />}
  </>
}