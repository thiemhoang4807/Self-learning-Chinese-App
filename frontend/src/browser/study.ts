import { createEmptyCard, fsrs } from 'ts-fsrs'
import { ApiError } from '../lib/api'
import type { Store } from './storage'
import type { Card, CardStatus, DrillMode, ItemType, Word, Rating, Dashboard } from '../types'
import catalog from './catalog.json'

const scheduler = fsrs()
export const cardKey = (type:ItemType, id:number) => id*3 + ['word','pattern','confusable'].indexOf(type)
export function status(row?:Store['cards'][string]):CardStatus|null {
  if (!row) return null
  if (row.ignored) return 'ignored'
  if (!row.schedule) return 'new'
  if (row.schedule.state !== 2) return 'learning'
  return row.schedule.stability >= 14 ? 'mastered' : 'review'
}
export function enqueue(store:Store, id:number) {
  const saved = store.cards[id]
  store.cards[id] = { ...saved, wrong:saved?.wrong || 0, ignored:false }
  return !saved || saved.ignored
}
export function rate(store:Store, id:number, body:{ rating:Rating; drill_mode:string; response_ms:number; review_token:string }) {
  const row = store.cards[id]
  if (!row || row.ignored) throw new ApiError(409,'Thẻ không còn trong lịch ôn.')
  if (store.reviews.some(r => r.token === body.review_token)) return row
  const now = new Date()
  const next = scheduler.next(row.schedule ?? createEmptyCard(now),now,body.rating).card
  row.schedule = { ...next, due:next.due.toISOString(), last_review:next.last_review?.toISOString() }
  if (body.rating === 1) row.wrong++
  store.reviews.push({ id, token:body.review_token, rating:body.rating, time:now.toISOString(), mode:body.drill_mode, ms:body.response_ms })
  return row
}

function merged<T extends {id:number}>(defaults:T[], edits:Record<string,T>) {
  return Array.from(new Map([...defaults,...Object.values(edits)].map(item=>[item.id,item])).values())
}
export function library(store:Store) {
  const words:Word[] = merged<Word>(catalog.words,Object.fromEntries(Object.values(store.words).map(w=>[w.id,{...w,status:null}])))
    .map(w=>({...w,status:status(store.cards[cardKey('word',w.id)])}))
  const patterns = merged(catalog.patterns,store.patterns)
  const sentences = merged<Store['sentences'][string]>(catalog.sentences,store.sentences)
  return { words,patterns,sentences }
}
function shuffled<T>(items:T[]) {
  const copy = [...items]
  for (let i=copy.length-1;i>0;i--) {
    const j = Math.floor(Math.random()*(i+1))
    ;[copy[i],copy[j]]=[copy[j],copy[i]]
  }
  return copy
}

function leech(saved?: Store['cards'][string]) {
  return saved && !saved.ignored && ((saved.schedule?.lapses ?? 0) >= 4 ||
    (saved.wrong >= 4 && saved.wrong/Math.max(saved.schedule?.reps ?? 1,1) >= .4))
}
export function dashboard(store:Store,words:Word[]):Dashboard {
  const imported = new Set(store.sources.flatMap(source=>source.words))
  const levels = [150,150,300,600,1300].map((total,index)=>{
    const list = words.filter(w=>w.hsk_level === index+1)
    return {level:index+1,total,available:list.length,mastered:list.filter(w=>w.status==='mastered').length,
      ingested:list.filter(w=>imported.has(w.id)).length}
  })
  const recent = new Set(store.reviews.filter(r=>Date.now()-Date.parse(r.time)<7*86400000).map(r=>r.id))
  const remaining = levels.reduce((n,l)=>n+l.total-l.mastered,0)
  const velocity = words.filter(w=>w.hsk_level && w.status==='mastered' && recent.has(cardKey('word',w.id))).length/7
  const leeches = words.flatMap(w=>{
    const id = cardKey('word',w.id)
    const row = store.cards[id]
    return leech(row) ? [{ ...w,word_id:w.id,card_id:id,wrong_count:row.wrong }] : []
  })
  return { levels, leeches, pace:{ remaining,words_per_day:velocity,
    projected_date:velocity ? new Date(Date.now()+86400000*remaining/velocity).toISOString().slice(0,10) : null } }
}

export function session(store:Store,q:URLSearchParams) {
  const { words, patterns, sentences } = library(store)
  const size = Math.max(1,Math.min(30,Number(q.get('size')) || 8))
  const mode = q.get('mode') || 'mixed'
  const sourceId = Number(q.get('source_id'))
  const source = store.sources.find(s=>s.id===sourceId)
  const level = Number(q.get('hsk_level'))
  if (sourceId && !source) throw new ApiError(404,'Không tìm thấy nguồn này.')
  const candidates:{ id:number; level:number; create:(index:number)=>Partial<Card> }[]=[]
  function add(type:ItemType,id:number,hsk:number|null,create:(index:number)=>Partial<Card>) {
    const key=cardKey(type,id)
    const saved=store.cards[key]
    if ((level && hsk!==level) || saved?.ignored || (q.get('leeches')==='true' && !leech(saved))) return
    candidates.push({ id:key, level:hsk || 6, create:i=>({item_type:type,item_id:id,...create(i)}) })
  }
  if (['mixed','listening','flashcard','cloze'].includes(mode)) {
    for (const word of words) {
      if (source && !source.words.includes(word.id)) continue
      if (!source && !word.status && !word.meaning_vi && !level) continue
      const examples=sentences.filter(s=>s.hanzi.includes(word.simplified))
      if (mode==='cloze' && !examples.length) continue
      add('word',word.id,word.hsk_level,i=>{
        const kinds = examples.length ? ['flashcard','listening','cloze'] : ['flashcard','listening']
        const reps = store.cards[cardKey('word',word.id)]?.schedule?.reps || 0
        const actual = (mode==='mixed' ? kinds[(i+reps)%kinds.length] : mode) as DrillMode
        const sample = actual==='cloze' ? examples[0] : null
        const hanzi = sample?.hanzi ?? word.simplified
        return {mode:actual,hanzi,answer:word.simplified,meaning_vi:word.meaning_vi,
          pinyin:sample?.pinyin || word.pinyin,han_viet:word.han_viet,audio_text:hanzi,sentences:examples,
          characters:Array.from(word.simplified).flatMap(c=>catalog.characters.filter(row=>row.char===c)),
          mnemonic_vi:word.mnemonic_vi,usage_note_vi:word.usage_note_vi,sentence_id:sample?.id ?? null,
          prompt:sample ? hanzi.replace(word.simplified,'＿＿') : '',
          choices:sample ? shuffled([word.simplified,...shuffled(words.filter(w=>w.id!==word.id && w.hsk_level===word.hsk_level)).slice(0,3).map(w=>w.simplified)]) : []}
      })
    }
  }
  if (!source && ['reverse','reorder','mixed'].includes(mode)) {
    for (const pattern of patterns) {
      const sample=sentences.find(s=>s.grammar_pattern_id===pattern.id)
      if (!sample) continue
      add('pattern',pattern.id,pattern.hsk_level,()=>{
        const actual=mode==='mixed' ? 'reorder' : mode as DrillMode
        const tiles=shuffled(sample.tiles)
        if(tiles.join('')===sample.hanzi) tiles.push(tiles.shift()!)
        return {mode:actual,hanzi:sample.hanzi,answer:sample.hanzi,prompt:sample.meaning_vi,meaning_vi:sample.meaning_vi,
          pinyin:sample.pinyin,audio_text:sample.hanzi,grammar_hint:pattern.pattern_formula,usage_note_vi:pattern.explanation_vi,
          tiles,sentence_id:sample.id,sentences:[sample]}
      })
    }
  }
  if (!source && ['mixed','confusable'].includes(mode)) {
    for(const pair of [...catalog.pairs,...store.pairs]) {
      if(mode==='mixed' && !store.cards[cardKey('confusable',pair.id)]) continue
      add('confusable',pair.id,pair.hsk_level,()=>{
        const prompt=pair.cloze_a_hanzi+'\n'+pair.cloze_b_hanzi
        const hanzi=prompt.replace(/[_＿]{2,}/,pair.word_a).replace(/[_＿]{2,}/,pair.word_b)
        return {mode:'confusable',prompt,hanzi,answer:pair.word_a+'\n'+pair.word_b,choices:shuffled([pair.word_a,pair.word_b]),meaning_vi:pair.diff_explanation_vi,audio_text:hanzi}
      })
    }
  }
  function rank(id:number) {
    const row=store.cards[id]
    if (leech(row)) return 0
    if (!row) return 3
    if (!row.schedule) return 2
    return Date.parse(row.schedule.due) <= Date.now() ? 1 : 4
  }
  const sorted=candidates.sort((a,b)=>rank(a.id)-rank(b.id) ||
    (store.cards[a.id]?.schedule?.due || '').localeCompare(store.cards[b.id]?.schedule?.due || '') ||
    a.level-b.level || a.id-b.id)
  const due=sorted.filter(item=>rank(item.id)<2)
  const fresh=sorted.filter(item=>[2,3].includes(rank(item.id)))
  const target=due.length ? Math.min(3,Math.floor(size/3),fresh.length) : size
  const selected=[...due.slice(0,size-target),...fresh.slice(0,target),...due.slice(size-target),...fresh.slice(target)]
  // A deliberate extra practice round remains possible once the whole set has been reviewed.
  if (!selected.length) selected.push(...sorted)
  const cards=selected.slice(0,size).map(({id,create},index)=>{
    if(!store.cards[id]) enqueue(store,id)
    return {id,status:status(store.cards[id]),characters:[],sentences:[],sentence_id:null,pinyin:'',han_viet:'',
      usage_note_vi:'',mnemonic_vi:'',grammar_hint:'',prompt:'',choices:[],tiles:[],...create(index)}
  })
  return {cards}
}