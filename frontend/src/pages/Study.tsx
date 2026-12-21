import { Art, drills, PracticeNav } from '../components/PracticeNav'
import { advance, begin, clearDraft, modes, paused, remember, repeatSkipped, stats, type Draft, type Round } from '../lib/practice'
import { Modal } from '../components/Modal'
import { ArrowRight, ChevronLeft, ListChecks, RotateCcw, SkipForward, Trophy, Undo2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useSearchParams, useLocation } from 'react-router-dom'
import { AudioLines, Check, Eye, Lightbulb, Sparkles, Volume2, X } from 'lucide-react'
import { CharacterDetails, Hanzi, Pinyin, useExperience } from '../components/Experience'
import { EditKnowledgeButton } from '../components/KnowledgeEditor'
import { PairClozeQuestions } from '../components/PairClozeQuestions'
import { Button, Empty, ErrorNotice, Loading, Notice, Panel, Speaker } from '../components/ui'
import { useAudio, usePreloadAudio } from '../hooks/useAudio'
import { useResource } from '../hooks/useResource'
import { api, errorMessage, reviewToken, withQuery } from '../lib/api'
import { Lookup } from '../components/Lookup'
import { tutorActive } from '../lib/tutor'
import { record } from '../lib/activity'
import { writingUrl } from '../lib/hanzi'
import { Brush } from 'lucide-react'
import type { Card, DrillMode, Pattern, Rating, ReverseFeedback, Sentence, Word } from '../types'

const labels: Record<DrillMode, string> = {
  flashcard: 'Nhận diện mặt chữ',
  listening: 'Nghe và gõ lại',
  cloze: 'Điền từ vào chỗ trống',
  reorder: 'Xếp từ thành câu',
  reverse: 'Dịch Việt sang Trung',
  confusable: 'Phân biệt từ dễ nhầm',
}

const ratingOptions: Array<{ value: Rating; label: string }> = [
  { value: 1, label: 'Chưa nhớ' },
  { value: 2, label: 'Khó nhớ' },
  { value: 3, label: 'Nhớ được' },
  { value: 4, label: 'Dễ nhớ' },
]

const normalizeHanzi = (value: string) => value.normalize('NFKC').replace(/[\p{P}\p{Z}\s]/gu, '')

interface ReviewInput {
  cardId: number
  rating: Rating
  drill_mode: DrillMode
  response_ms: number
  review_token: string
}

export function Study() {
  const { pathname, search } = useLocation()
  return <StudyRoute key={search} path={pathname + (search || '?size=8')} />
}

function StudyRoute({ path }: { path: string }) {
  const [query] = useSearchParams()
  const [resume, setResume] = useState(() => paused().find(r => r.path === path))
  const mode = query.get('mode') || 'mixed'
  const title = modes[mode as keyof typeof modes] || modes.mixed
  const resource = useResource<{ cards: Card[] }>(resume ? null : withQuery('/study/session', {
    size: query.get('size') ?? 8, mode, source_id: query.get('source_id'),
    hsk_level: query.get('hsk_level'), leeches: query.get('leeches'),
  }))
  const initial = resume || (resource.data?.cards.length ? begin(path, title, resource.data.cards) : null)

  function restart() {
    remember(path)
    setResume(undefined)
    resource.setData(null)
    resource.reload()
  }
  return <div className="page-stack study-room">
    {initial ? <StudySession initial={initial} onRestart={restart} /> :
      <>
        <PracticeNav title={title} />
        {resource.loading && <Loading label="Đang chọn thẻ ôn…" />}
        <ErrorNotice message={resource.error} retry={resource.reload} />
        {resource.data && <Panel className="session-done">
          <Empty>Chưa có thẻ phù hợp với lựa chọn này. Thử mọi cấp độ hoặc đổi dạng bài nhé.</Empty>
          <div className="actions">
            {(query.has('source_id') || query.has('hsk_level') || query.has('leeches')) &&
              <Link className="button button-primary" to={withQuery('/hoc', { mode })}>Bỏ bộ lọc</Link>}
            <Link className="button" to="/">Về hôm nay</Link>
          </div>
        </Panel>}
      </>}
  </div>
}

function StudySession({ initial, onRestart }: { initial: Round; onRestart: () => void }) {
  const [round, setRound] = useState(initial)
  const startingRound = useRef(initial)
  const [map, setMap] = useState(false)
  const [storageError, setStorageError] = useState(false)
  const { cards, index, marks, drafts, path, title } = round
  const { done, skipped } = stats(round)
  const [saving, setSaving] = useState(false)
  const [unsaved, setUnsaved] = useState<ReviewInput | null>(null)
  const [reviewError, setReviewError] = useState('')
  const reviewInProgress = useRef(false)
  const card = cards[index]
  usePreloadAudio(cards.slice(index + 1, index + 4).map(item => item.audio_text))
  useEffect(() => {
    const current = round === startingRound.current ? round : { ...round, updated: Date.now() }
    setStorageError(!remember(path, current))
  }, [path, round])
  useEffect(() => { window.scrollTo(0, 0) }, [index, path])
  function jump(i: number) {
    if (reviewInProgress.current || marks[i]) return
    setUnsaved(null)
    setRound(r => ({ ...r, index: i }))
    setMap(false)
  }
  function skip() {
    if (reviewInProgress.current) return
    setUnsaved(null)
    setRound(r => advance(r, 0))
  }
  function edit(patch: Partial<Draft>) {
    setRound(r => r.index !== index ? r : { ...r, drafts: {
      ...r.drafts, [index]: { ...(r.drafts[index] ?? clearDraft()), ...patch },
    } })
  }

  async function sendReview(input: ReviewInput) {
    if (reviewInProgress.current) return
    reviewInProgress.current = true
    setReviewError('')
    setSaving(true)
    try {
      const { cardId, ...body } = input
      await api('/study/cards/' + cardId + '/review', { body })
      record('cards')
      setRound(r => advance(r, input.rating))
      setUnsaved(null)
    } catch (cause) {
      setUnsaved(input)
      setReviewError(errorMessage(cause))
    } finally {
      reviewInProgress.current = false
      setSaving(false)
    }
  }

  function rate(value: Rating, responseTime: number) {
    if (!card || unsaved || reviewInProgress.current) return
    const input = {
      cardId: card.id,
      rating: value,
      drill_mode: card.mode,
      response_ms: Math.min(3_600_000, Math.max(0, Math.round(responseTime))),
      review_token: reviewToken(),
    }
    void sendReview(input)
  }

  function setCards(update: (cards: Card[]) => Card[]) {
    setRound(r => {
      const cards = update(r.cards)
      if (cards.length === r.cards.length) return { ...r, cards }
      const positions = cards.map(c => r.cards.findIndex(old => old.id === c.id))
      const marks = positions.map(i => r.marks[i])
      const drafts = Object.fromEntries(positions.map((i,k) => [k, r.drafts[i]]).filter(([,d]) => d))
      const next = marks.indexOf(null)
      return { ...r, cards, drafts, marks, index: next < 0 ? cards.length : next }
    })
  }

  function saveWord(word: Word) {
    setCards(current => current.flatMap((item, position) => {
      if (item.item_type !== 'word' || item.item_id !== word.id) return [item]
      if (word.status === 'ignored' && position >= index) return []
      return [{
        ...item,
        pinyin: item.hanzi === word.simplified ? word.pinyin : item.pinyin,
        han_viet: word.han_viet,
        meaning_vi: word.meaning_vi,
        mnemonic_vi: word.mnemonic_vi,
        usage_note_vi: word.usage_note_vi,
        status: word.status ?? item.status,
      }]
    }))
  }

  function savePattern(pattern: Pattern) {
    setCards(current => current.map(item => item.item_type === 'pattern' && item.item_id === pattern.id
      ? {
          ...item,
          meaning_vi: item.sentence_id === null ? pattern.explanation_vi : item.meaning_vi,
          usage_note_vi: item.sentence_id === null ? pattern.structure_notes_vi : pattern.explanation_vi,
        }
      : item))
  }

  function saveSentence(sentence: Sentence) {
    setCards(current => current.map(item => {
      const updated = { ...item, sentences: item.sentences.map(previous => previous.id === sentence.id ? sentence : previous) }
      if (item.sentence_id !== sentence.id) return updated
      return {
        ...updated,
        pinyin: sentence.pinyin,
        meaning_vi: item.item_type === 'pattern' ? sentence.meaning_vi : item.meaning_vi,
        prompt: item.mode === 'reverse' || item.mode === 'reorder' ? sentence.meaning_vi : item.prompt,
      }
    }))
  }

  const previous = index ? marks.lastIndexOf(0, index - 1) : -1
  const icon = card ? drills.findIndex(([, ,mode]) => mode === card.mode) : -1
  return <>
    <PracticeNav title={title} pause={!!card} disabled={saving} />
    {storageError && <ErrorNotice message="Máy không còn đủ chỗ để lưu buổi ôn dở. Các lượt đã chấm vẫn được ghi riêng." />}
    {card ? <>
      <div className="round-line">
        <div className="round-caption" aria-live="polite"><b>Câu {index+1}/{cards.length}</b>
          <span>{done} đã ôn{skipped ? ' · ' + skipped + ' bỏ qua' : ''}</span></div>
        <Button variant="quiet" disabled={saving} onClick={() => setMap(true)}><ListChecks size={18} />Danh sách</Button>
        <div className="segments" aria-hidden="true">{marks.map((m,i) =>
          <span key={i} className={i === index ? 'now' : m === 0 ? 'deferred' : m ? 'done' : ''} />)}</div>
      </div>
      <div className="exercise-deck">
        <div className="task-line">
          <div>{icon >= 0 && <Art index={icon} />}<b>{labels[card.mode]}</b></div>
          <Button className="skip-card" onClick={skip} disabled={saving} title="Bỏ qua, không đổi lịch ôn (S)">Bỏ qua <SkipForward size={17} /></Button>
        </div>
        {unsaved && <ErrorNotice message={'Chưa lưu được. ' + reviewError} retry={() => void sendReview(unsaved)} />}
        <ReviewCard key={card.id} card={card} onRate={rate} ratingDisabled={saving || Boolean(unsaved)}
          draft={drafts[index] || clearDraft()} edit={edit} skip={skip}
          onWordSaved={saveWord} onPatternSaved={savePattern} onSentenceSaved={saveSentence} />
      </div>
      <div className="round-foot">
        {skipped && previous >= 0 ? <Button variant="quiet" disabled={saving} onClick={() => jump(previous)}>
          <ChevronLeft size={17} />Về câu {previous+1} đã bỏ qua</Button> : <span>Bỏ qua không đổi lịch ôn. Bạn có thể quay lại ở cuối lượt.</span>}
      </div>
    </> : <Panel className="session-done round-result">
      <Trophy size={48} color="#e6a315" />
      <h2>{done ? 'Bạn đã ôn ' + done + '/' + cards.length + ' thẻ' : 'Mình thử lại từng câu nhé?'}</h2>
      <p className="ink-count">+{done * 5} XP · {skipped ? skipped + ' câu đã bỏ qua' : 'Đã đi hết lượt này!'}</p>
      {skipped > 0 && <Button variant="primary" onClick={() => setRound(repeatSkipped)}>
        <RotateCcw size={17} />Làm lại {skipped} câu đã bỏ qua</Button>}
      {done > 0 && <details className="recap"><summary>Xem lại {done} thẻ đã chấm</summary>
        {cards.map((item,i) => marks[i] ? <div key={item.id}>
          <Hanzi text={item.hanzi} /><span>{item.meaning_vi}</span>
          <span>{ratingOptions[Number(marks[i])-1].label}</span><Speaker text={item.audio_text} /></div> : null)}
      </details>}
      <div className="actions">
        <Button variant={skipped ? 'secondary' : 'primary'} onClick={onRestart}>Lượt mới <ArrowRight size={16} /></Button>
        <Link className="button" to="/">Về hôm nay</Link>
      </div>
    </Panel>}
    {map && <Modal title="Danh sách câu" onClose={() => setMap(false)}>
      <p>Chọn câu chưa làm hoặc đã bỏ qua để quay lại. Bạn có thể xem lại các thẻ đã chấm vào cuối lượt.</p>
      <div className="round-map">{cards.map((item,i) =>
        <Button key={item.id} onClick={() => jump(i)} disabled={!!marks[i]} aria-pressed={index === i}>
          <b>{i+1}</b> {labels[item.mode]}<span>{marks[i] ? 'Đã ôn' : index === i ? 'Đang làm' : marks[i] === 0 ? 'Bỏ qua' : 'Chưa làm'}</span>
        </Button>)}</div>
    </Modal>}
  </>
}

function ReviewCard({ card, draft, edit, skip, onRate, ratingDisabled, onWordSaved, onPatternSaved, onSentenceSaved }: {
  card: Card
  draft: Draft
  edit: (patch: Partial<Draft>) => void
  skip: () => void
  onRate: (rating: Rating, responseTime: number) => void
  ratingDisabled: boolean
  onWordSaved: (word: Word) => void
  onPatternSaved: (pattern: Pattern) => void
  onSentenceSaved: (sentence: Sentence) => void
}) {
  const { preferences } = useExperience()
  const audio = useAudio()
  const {revealed, input, tiles, correct, submitted} = draft
  const [hint, setHint] = useState(false)
  const active = useRef(true)
  useEffect(() => {
    active.current = true
    return () => { active.current = false }
  }, [])
  const [pinyin, setPinyin] = useState<boolean | null>(null)
  const [rate, setRate] = useState(1)
  const [feedback, setFeedback] = useState<ReverseFeedback | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const started = useRef(performance.now())
  const mode = card.mode
  const play = audio.play
  const listening = mode === 'listening'
  const showPinyinControl = revealed || mode === 'flashcard'
  const canPlay = Boolean(card.audio_text) && (listening || revealed || mode === 'flashcard')
  const pinyinVisible = pinyin ?? (revealed || preferences.pinyin)

  useEffect(() => {
    if (listening) play(card.audio_text, rate)
  }, [listening, play, card.audio_text, rate])

  function togglePinyin() {
    setPinyin(!pinyinVisible)
  }

  function flip() {
    if (busy) return
    if (revealed) retry()
    else edit({ revealed: true })
  }

  function retry() {
    edit({ revealed: false, correct: null, submitted: '' })
    setFeedback(null)
    setError('')
    setHint(false)
    started.current = performance.now()
  }

  function compare(value: string) {
    const match = mode === 'confusable'
      ? value.split('\n').every((v,i) => normalizeHanzi(v) === normalizeHanzi(pairLines(card.answer)[i]))
      : normalizeHanzi(value) === normalizeHanzi(card.answer || card.hanzi)
    edit({ correct: match, submitted: value, revealed: true })
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.isComposing || document.querySelector('dialog[open]')) return
      const active = event.target instanceof HTMLElement ? event.target : null
      if (active?.closest('input, textarea, select, [contenteditable]')) return
      const key = event.key.toLowerCase()
      if (key === 's' || key === 'arrowright') {
        event.preventDefault()
        skip()
      } else if (key === ' ' && !active?.closest('button, a, summary')) {
        event.preventDefault()
        flip()
      } else if (key === 'r' && canPlay) {
        event.preventDefault()
        play(card.audio_text, rate)
      } else if (key === 'p' && showPinyinControl) {
        event.preventDefault()
        togglePinyin()
      } else if (revealed && !ratingDisabled && /^[1-4]$/.test(key)) {
        event.preventDefault()
        onRate(Number(key) as Rating, performance.now() - started.current)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  async function submit(value: string) {
    if (!value.trim() || busy || revealed) return
    setError('')
    if (mode === 'reverse' && !tutorActive()) {
      compare(value)
      return
    }
    if (mode === 'reverse') {
      if (card.sentence_id === null) {
        setError('Thẻ này chưa có câu mẫu để chấm.')
        return
      }
      setBusy(true)
      try {
        setFeedback(await api<ReverseFeedback>('/ai/reverse-translation', { body: { sentence_id: card.sentence_id, answer: value } }))
        if (active.current) edit({ revealed: true, submitted: value })
      } catch (cause) {
        if (!active.current) return
        setError('Chưa chấm được bằng AI. Bạn có thể so với câu mẫu. ' + errorMessage(cause))
        compare(value)
      } finally {
        setBusy(false)
      }
      return
    }
    compare(value)
  }

  function submitTyped(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void submit(input)
  }

  return <>
    <Panel className="review-panel">
      <div className="review-toolbar">
        {!revealed && mode !== 'flashcard' && mode !== 'confusable' && <Button variant="quiet" aria-pressed={hint} onClick={() => setHint(!hint)}>
          <Lightbulb size={17} />{hint ? 'Ẩn gợi ý' : 'Gợi ý'}
        </Button>}
        {showPinyinControl && <Button variant="quiet" aria-pressed={pinyinVisible} onClick={togglePinyin}>
          <Eye size={17} />{pinyinVisible ? 'Ẩn Pinyin' : 'Hiện Pinyin'}
        </Button>}
        {canPlay && (!listening || revealed) && <Button variant="quiet" onClick={() => play(card.audio_text, rate)}><Volume2 size={18} />Nghe</Button>}
        {listening && <Button variant="quiet" aria-label="Đổi tốc độ nghe" onClick={() => setRate(rate === 1 ? 0.85 : rate === 0.85 ? 1.2 : 1)}>{String(rate).replace('.',',')} ×</Button>}
      </div>

      {hint && !revealed && <p className="hint-line" role="status">{listening ? card.pinyin || card.meaning_vi :
        mode === 'reorder' ? 'Bắt đầu với ' + Array.from(card.hanzi)[0] :
        mode === 'reverse' ? card.grammar_hint || card.pinyin : card.meaning_vi || card.pinyin}</p>}
      {!revealed && mode === 'flashcard' && <div className="flashcard-face">
        <Hanzi className="focus-hanzi" text={card.hanzi} />
        <Pinyin text={card.pinyin} visible={pinyinVisible} />
        <Button variant="primary" onClick={flip}><Eye size={18} />Lật thẻ</Button>
      </div>}

      {!revealed && listening && <div className="listen-face">
        <button type="button" className={'listen-orb' + (audio.playing ? ' is-playing' : '')} onClick={() => play(card.audio_text, rate)} aria-label="Nghe câu" title="Nghe câu">
          <AudioLines size={38} />
        </button>
        <h2>Nghe rồi thử gõ lại</h2>
        <form className="answer-form" onSubmit={submitTyped}>
          <label className="sr-only" htmlFor="listening-answer">Câu bạn nghe được</label>
          <input id="listening-answer" lang="zh-Hans" value={input} onChange={event => edit({ input: event.target.value })} placeholder="Gõ tiếng Trung" />
          <Button type="submit" variant="primary" disabled={!input.trim()}>Kiểm tra</Button>
        </form>
      </div>}

      {!revealed && mode === 'cloze' && <div className="exercise">
        <h2 className="exercise-prompt"><Hanzi text={card.prompt} /></h2>
        <div className="choices">
          {card.choices.map((choice, optionIndex) => <Button key={optionIndex} onClick={() => void submit(choice)}><Hanzi text={choice} linked={false} /></Button>)}
        </div>
        <form className="answer-form" onSubmit={submitTyped}>
          <label className="sr-only" htmlFor="cloze-answer">Từ còn thiếu</label>
          <input id="cloze-answer" lang="zh-Hans" value={input} onChange={event => edit({ input: event.target.value })} placeholder="Hoặc gõ từ còn thiếu" />
          <Button type="submit" variant="primary" disabled={!input.trim()}>Kiểm tra</Button>
        </form>
      </div>}

      {!revealed && mode === 'confusable' && <div className="exercise">
        <h2>Chọn từ phù hợp cho từng câu</h2>
        <PairClozeQuestions prompts={pairLines(card.prompt)} choices={card.choices} correct={pairLines(card.answer)}
          draft={draft.pair} onChange={pair => edit({ pair })}
          onSubmit={answers => void submit(answers.join('\n'))} />
      </div>}

      {!revealed && mode === 'reorder' && <div className="exercise">
        <h2>Xếp các từ theo đúng thứ tự</h2>
        {card.prompt && <p>{card.prompt}</p>}
        <div className="tile-tray" aria-label="Câu của bạn">
          {tiles.length === 0 && <span className="muted">Chọn từ để ghép thành câu.</span>}
          {tiles.map((tile, position) => <Button key={tile} onClick={() => edit({ tiles: tiles.filter((_, index) => index !== position) })}
            aria-label={'Bỏ từ ' + card.tiles[tile]}><Hanzi text={card.tiles[tile]} linked={false} /></Button>)}
        </div>
        <div className="choices">
          {card.tiles.map((tile, tileIndex) => <Button key={tileIndex} disabled={tiles.includes(tileIndex)}
            onClick={() => edit({ tiles: [...tiles, tileIndex] })}><Hanzi text={tile} linked={false} /></Button>)}
        </div>
        <div className="actions">
          {tiles.length > 0 && <Button onClick={() => edit({ tiles: tiles.slice(0,-1) })}><Undo2 size={17} />Hoàn tác</Button>}
          <Button variant="primary" disabled={!tiles.length}
          onClick={() => void submit(tiles.map(tile => card.tiles[tile]).join(''))}>Kiểm tra thứ tự</Button>
        </div>
      </div>}

      {!revealed && mode === 'reverse' && <form className="exercise" onSubmit={submitTyped}>
        <h2>{card.prompt}</h2>
        <label>Viết câu tiếng Trung
          <textarea readOnly={busy} lang="zh-Hans" value={input} onChange={event => edit({ input: event.target.value })} rows={2} maxLength={500} />
        </label>
        {card.tiles.length > 0 && <div className="choices">
          {card.tiles.map((tile, index) => <Button disabled={busy} key={index} onClick={() => edit({ input: (input + tile).slice(0,500) })}><Hanzi text={tile} linked={false} /></Button>)}
        </div>}
        <Button type="submit" variant="primary" disabled={!input.trim() || busy}>{busy ? 'Đang chấm câu…' : tutorActive() ? 'Chấm câu' : 'So với câu mẫu'}</Button>
      </form>}

      {revealed && <div className="revealed-face">
        {submitted && correct !== true && <p className="your-answer">Bạn trả lời <b lang="zh-Hans">{submitted.replace('\n',' / ')}</b></p>}
        {correct !== null && <p className={'answer-result ' + (correct ? 'answer-correct' : 'answer-incorrect')}>
          {correct ? <Check size={18} /> : <X size={18} />}{correct ? 'Đúng rồi' : mode === 'reverse' ? 'Khác câu mẫu. Cách dịch khác vẫn có thể đúng.' : 'Cùng xem lại đáp án'}
        </p>}
        <Hanzi className={'focus-hanzi' + (listening || card.hanzi.length > 4 || mode === 'confusable' ? ' transcript' : '')} text={card.hanzi || card.answer} />
        <Pinyin text={card.pinyin} visible={pinyinVisible} />
        {card.answer && card.answer !== card.hanzi && mode === 'cloze' && <div className="detail-line"><strong>Từ cần điền</strong><Hanzi text={card.answer} /></div>}
        {card.han_viet && <div className="detail-line"><strong>Âm Hán Việt</strong><span>{card.han_viet}</span></div>}
        {card.meaning_vi && <p className="answer-meaning">{card.meaning_vi}</p>}
        {!card.meaning_vi && card.item_type === 'word' && <>
          <p className="muted">Chưa có nghĩa tiếng Việt. Bạn có thể bổ sung khi sửa từ.</p>
          <Lookup id={card.item_id} word={card.answer || card.hanzi} saved={onWordSaved} />
        </>}
        <div className="rating-area">
          <div className="split"><strong>Chọn mức nhớ để đi tiếp</strong>
            <Button variant="quiet" disabled={ratingDisabled} onClick={retry}><RotateCcw size={16} />{mode === 'flashcard' ? 'Lật lại' : 'Thử lại'}</Button>
          </div>
          <div className="rating-grid" aria-label="Bạn nhớ thẻ này thế nào?">
            {ratingOptions.map(option => <Button key={option.value} className={'rating rating-' + option.value}
              disabled={ratingDisabled} onClick={() => onRate(option.value, performance.now() - started.current)}>
              <kbd>{option.value}</kbd>{option.label}
            </Button>)}
          </div>
        </div>
        {card.usage_note_vi && <p className="muted">{card.usage_note_vi}</p>}
        {card.mnemonic_vi && <p className="mnemonic">{card.mnemonic_vi}</p>}
        {feedback && <div className="feedback">
          <strong>{feedback.score}/100</strong>
          <p>{feedback.feedback_vi}</p>
          {feedback.corrections.map((entry, index) => <div className="correction" key={index}>
            <div className="actions"><del><Hanzi text={entry.original} /></del><Hanzi text={entry.correction} /></div>
            <p>{entry.explanation_vi}</p>
          </div>)}
          <p><strong>Câu tự nhiên hơn</strong></p>
          <Hanzi text={feedback.corrected_hanzi} />
        </div>}
        {card.characters.length > 0 && <details className="characters-details">
          <summary>Chiết tự và mẹo nhớ</summary>
          {card.characters.map((character, position) => <div className="definition" key={character.char + '-' + position}>
            <Hanzi text={character.char} /><CharacterDetails character={character} pinyinVisible={pinyinVisible} />
          </div>)}
        </details>}
        <div className="actions">
          {card.item_type === 'word' && <Link className="button" to={writingUrl(card.answer || card.hanzi)}><Brush size={17} />Luyện viết</Link>}
          {card.item_type === 'word' && <EditKnowledgeButton kind="word" id={card.item_id} onSaved={onWordSaved} />}
          {card.item_type === 'pattern' && <EditKnowledgeButton kind="pattern" id={card.item_id} onSaved={onPatternSaved} />}
          {card.sentence_id !== null && <EditKnowledgeButton kind="sentence" id={card.sentence_id} onSaved={onSentenceSaved} />}
        </div>
      </div>}

      {!revealed && mode !== 'flashcard' && <Button className="reveal-button" variant="quiet" disabled={busy} onClick={flip}><Eye size={18} />Xem đáp án</Button>}
      <ErrorNotice message={error} />
      {audio.error && <p className="muted" role="status">{audio.error}</p>}
    </Panel>

    {revealed && <>
      <ExampleSentences card={card} pinyinOverride={pinyin} onSentenceSaved={onSentenceSaved} />
    </>}

    <div className="keyboard-guide" aria-label="Phím tắt">
      <span><kbd>S</kbd> Bỏ qua</span><span><kbd>Space</kbd> Xem đáp án</span><span><kbd>R</kbd> Nghe lại</span>
      <span><kbd>P</kbd> Pinyin</span><span><kbd>1–4</kbd> Mức độ nhớ</span>
    </div>
  </>
}

function pairLines(value: string): [string, string] {
  const [first = '', second = ''] = value.split('\n')
  return [first, second]
}

function ExampleSentences({ card, pinyinOverride, onSentenceSaved }: {
  card: Card
  pinyinOverride: boolean | null
  onSentenceSaved: (sentence: Sentence) => void
}) {
  const [generated, setGenerated] = useState<Sentence[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const canGenerate = tutorActive() && (card.item_type === 'word' || card.item_type === 'pattern')
  if (card.sentences.length === 0 && !canGenerate) return null

  async function generate() {
    setBusy(true)
    setError('')
    try {
      const result = await api<{ sentences: Sentence[] }>('/ai/examples', { body: { item_type: card.item_type, item_id: card.item_id } })
      setGenerated(current => [...new Map([...current, ...result.sentences].map(sentence => [sentence.id, sentence])).values()])
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  const sentences = [...new Map([...card.sentences, ...generated].map(sentence => [sentence.id, sentence])).values()]

  return <Panel title="Câu ví dụ">
    {sentences.length > 0 && <div className="example-list">
      {sentences.map(sentence => <div className="example-row" key={sentence.id}>
        <div>
          <Hanzi text={sentence.hanzi} />
          <Pinyin text={sentence.pinyin} visible={pinyinOverride ?? undefined} />
          <p>{sentence.meaning_vi}</p>
        </div>
        <div className="actions example-actions">
          <Speaker text={sentence.hanzi} />
          <EditKnowledgeButton kind="sentence" id={sentence.id} label="Sửa câu" onSaved={updated => {
            setGenerated(current => current.map(item => item.id === updated.id ? updated : item))
            onSentenceSaved(updated)
          }} />
        </div>
      </div>)}
    </div>}
    <ErrorNotice message={error} />
    {generated.length > 0 && <Notice>Đã lưu câu mới vào kho.</Notice>}
    {canGenerate && <Button disabled={busy} onClick={() => void generate()}><Sparkles size={18} />{busy ? 'Đang tạo câu…' : 'Tạo câu ví dụ mới'}</Button>}
  </Panel>
}
