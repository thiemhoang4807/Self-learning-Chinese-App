import { ApiError, type RequestOptions } from '../lib/api'
import { backup, mutate, read, type Store } from './storage'
import { cardKey, dashboard, enqueue, library, rate, session, status } from './study'
import type { ItemType, Preferences, ReaderToken, StagedWord, Staging, Word } from '../types'
import catalog from './catalog.json'
import { tutor, tutorActive } from '../lib/tutor'
import type { Pair, Sentence, StoryAttempt } from '../types'

const normalized = (s:string) => s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/\s/g,'')
const han = (s:string) => /\p{Script=Han}/u.test(s)
function segment(text:string, words:Word[]):ReaderToken[] {
  if (!han(text)) throw new ApiError(422,'Hãy nhập văn bản có chữ Hán.')
  const lookup = new Map(words.map(w=>[w.simplified,w]))
  const max = words.reduce((n,w)=>Math.max(n,w.simplified.length),1)
  const tokens:ReaderToken[]=[]
  for(let i=0;i<text.length;) {
    let word
    for(let length=Math.min(text.length-i,max);length>0;length--) {
      word = lookup.get(text.slice(i,i+length))
      if (word) break
    }
    const value=word?.simplified || String.fromCodePoint(text.codePointAt(i)!)
    tokens.push({text:value,word:word ?? null})
    i+=value.length
  }
  return tokens
}
async function extract(body:FormData, words:Word[]):Promise<Staging> {
  const file=body.get('file')
  if (tutorActive() && !(file instanceof File && /\.csv$/i.test(file.name))) {
    const binary=file instanceof File && !/\.txt$/i.test(file.name)
    if(file instanceof File && file.size>3000000) throw new ApiError(422,'Chọn tệp nhỏ hơn 3 MB.')
    let payload
    if (binary) {
      const data=await new Promise<string>((resolve,reject)=>{
        const reader=new FileReader()
        reader.onload=()=>resolve(String(reader.result).split(',')[1])
        reader.onerror=()=>reject(new ApiError(422,'Không đọc được tài liệu.'))
        reader.readAsDataURL(file)
      })
      payload={file:{data,mimeType:file.type}}
    } else payload={text:file instanceof File ? await file.text() : String(body.get('text')||'')}
    const result=await tutor<{title:string;words:Word[]}>('extract',payload)
    const staged=result.words.filter(w=>han(w.simplified)).slice(0,30).map(w=>{
      const old=words.find(item=>item.simplified===w.simplified)
      return {...w,traditional:null,hsk_level:old?.hsk_level ?? null,characters:[],existing:Boolean(old?.meaning_vi)}
    })
    if(!staged.length) throw new ApiError(422,'Gemini chưa tìm thấy từ trong tài liệu.')
    return {title:result.title,source_type:file instanceof File?'text':'paste',summary_note:'',notice_vi:'Hãy kiểm tra nghĩa và Pinyin do Gemini gợi ý trước khi lưu.',words:staged,grammar_patterns:[],sentences:[]}
  }
  if (file instanceof File && (file.size>1024*1024 || !/\.(csv|txt)$/i.test(file.name))) throw new ApiError(422,'Chọn tệp TXT hoặc CSV tối đa 1 MB.')
  const text=file instanceof File ? await file.text() : String(body.get('text') || '')
  if (text.length>20000) throw new ApiError(422,'Mỗi lần nạp tối đa 20.000 ký tự.')
  const result = new Map<string,StagedWord>()
  function add(simplified:string, word?:Word|null, meaning='') {
    if (!han(simplified) || result.has(simplified)) return
    const pinyin = Array.from(simplified).map(c=>catalog.characters.find(v=>v.char===c)?.pinyin || '').join(' ').trim()
    result.set(simplified,{simplified,traditional:null,pinyin,han_viet:'',pos:'',hsk_level:null,
      mnemonic_vi:'',usage_note_vi:'',...word,meaning_vi:word?.meaning_vi || meaning,characters:[],existing:Boolean(word?.meaning_vi)})
  }
  for (const line of text.split(/\r?\n/)) {
    const match=line.trim().match(/^(\p{Script=Han}{1,40})\s*[,\t|]\s*(.+)$/u)
    if (match) add(match[1],words.find(w=>w.simplified===match[1]),match[2])
    else if (han(line)) segment(line,words).forEach(token=>add(token.text,token.word))
    if (result.size>200) throw new ApiError(422,'Hãy chia văn bản thành các nhóm tối đa 200 từ.')
  }
  if (!result.size) throw new ApiError(422,'Chưa tìm thấy chữ Hán trong tài liệu.')
  return { title:file instanceof File ? file.name : 'Từ vựng của tôi', source_type:file instanceof File ? 'text':'paste',
    summary_note:'',notice_vi:'Đối chiếu với từ điển trên máy. Điền nghĩa cho từ mới hoặc bỏ chọn từ chưa muốn lưu.',
    words:[...result.values()],grammar_patterns:[],sentences:[] }
}
function saveSource(store:Store, stage:Staging) {
  const {words}=library(store)
  const ids = new Set<number>()
  let next = Math.max(10000,...words.map(w=>w.id))+1
  for (const item of stage.words) {
    const simplified=item.simplified.trim()
    if(!han(simplified) || simplified.length>80) throw new ApiError(422,'Mỗi từ cần chứa chữ Hán và dài tối đa 80 ký tự.')
    const old=words.find(w=>w.simplified===simplified)
    const id = old?.id || next++
    if (!old?.meaning_vi) {
      const value = { ...item, simplified, id }
      store.words[id]=value
      if (!old) words.push({...value,status:null})
    }
    ids.add(id)
  }
  const source={ id:Date.now(), title:stage.title, summary_note:stage.summary_note, source_type:stage.source_type==='paste'?'paste' as const:'text' as const,
    created_at:new Date().toISOString(), word_count:ids.size, pattern_count:0, sentence_count:0, words:[...ids] }
  store.sources.unshift(source)
  return source
}

function listPage<T extends object>(items:T[],q:URLSearchParams) {
  const term=normalized(q.get('q') || '')
  const matches=term ? items.filter(item=>Object.values(item).some(value=>typeof value==='string' && normalized(value).includes(term))) : items
  const offset=Number(q.get('offset'))||0
  return { items:matches.slice(offset,offset+(Number(q.get('limit'))||24)), total:matches.length }
}
function edit(store:Store, collection:'words'|'patterns'|'sentences',id:number,patch?:Record<string,unknown>) {
  const current=library(store)[collection].find(item=>item.id===id)
  if (!current) throw new ApiError(404,'Không tìm thấy mục này.')
  if (!patch) return current
  const result={...current,...patch}
  if (collection==='words' && 'simplified' in result) {
    const key=cardKey('word',id)
    if(patch.status) {
      enqueue(store,key)
      store.cards[key].ignored=patch.status==='ignored'
    }
    result.status=status(store.cards[key])
    store.words[id]=result
  } else if ('pattern_formula' in result) store.patterns[id]=result
  else if ('hanzi' in result) store.sentences[id]=result
  return result
}

export async function browserRequest(url:string, options:RequestOptions={}):Promise<Response> {
  options.signal?.throwIfAborted()
  const {pathname:path,searchParams:q}=new URL(url,location.origin)
  const data=options.body
  const ok=(value:unknown)=>Response.json(value)
  if(path==='/backup/preferences') {
    if(!data) return ok((await read()).preferences)
    return ok(await mutate(store=>store.preferences={theme:'light',pinyin:false,...store.preferences,...data as Partial<Preferences>}))
  }
  if(path==='/backup/export'||path==='/backup/import') return backup(path,options)
  if(path==='/study/session') return ok(await mutate(store=>session(store,q)))
  if(path==='/study/queue') {
    const {item_type,item_ids}=data as {item_type:ItemType;item_ids:number[]}
    return ok(await mutate(store=>({queued:item_ids.filter(id=>enqueue(store,cardKey(item_type,id))).length})))
  }
  if(path.startsWith('/study/cards/')) return ok(await mutate(store=>rate(store,Number(path.split('/')[3]),data as Parameters<typeof rate>[2])))
  if(path==='/ingestion/save') return ok(await mutate(store=>saveSource(store,data as Staging)))
  if(path.startsWith('/sources/')) {
    const id=Number(path.split('/')[2])
    if(options.method==='DELETE') {
      await mutate(store=>{store.sources=store.sources.filter(s=>s.id!==id)})
      return new Response(null,{status:204})
    }
    return ok(await mutate(store=>{
      const source=store.sources.find(s=>s.id===id)
      if(!source) throw new ApiError(404,'Không tìm thấy nguồn.')
      return Object.assign(source,data)
    }))
  }
  const entity=path.match(/^\/(words|patterns|sentences)\/(\d+)$/)
  if(entity) {
    const item=(store:Store)=>edit(store,entity[1] as 'words'|'patterns'|'sentences', Number(entity[2]),data as Record<string,unknown>)
    return ok(data ? await mutate(item) : item(await read()))
  }
  const store=await read()
  const {words,patterns,sentences}=library(store)
  options.signal?.throwIfAborted()
  if(path==='/ingestion/sources') return ok(store.sources)
  if(path==='/ingestion/extract') return ok(await extract(data as FormData,words))
  if(path==='/health') return ok({status:'ok',database:'ok',hsk_word_count:words.filter(w=>w.hsk_level).length,tts_cache_count:0,gemini_configured:false})
  if(path==='/dashboard') return ok(dashboard(store,words))
  if(path.startsWith('/dashboard/gaps/')) {
    const imported=new Set(store.sources.flatMap(s=>s.words))
    return ok(listPage(words.filter(w=>w.hsk_level===Number(path.split('/')[3]) && !imported.has(w.id)),q))
  }
  if(path==='/vault/words') return ok(listPage(words.filter(w=>!q.get('level') || Number(w.hsk_level)===Number(q.get('level'))),q))
  if(path==='/patterns') return ok(listPage(patterns,q))
  if(path==='/sentences') return ok(listPage(sentences,q))
  if(path.startsWith('/vault/characters/')) {
    const char=decodeURIComponent(path.split('/')[3])
    const character=catalog.characters.find(c=>c.char===char) ?? {char,components_json:[],radical:'',han_viet:'',pinyin:'',mnemonic_vi:''}
    return ok({character,words:words.filter(w=>w.simplified.includes(char))})
  }
  if(path==='/reader/segment') return ok({tokens:segment((data as {text:string}).text,words)})
  if(path==='/reader/lookup') {
    const word=words.find(w=>w.simplified===(data as {word:string}).word)
    if(!word) throw new ApiError(404,'Từ này chưa có trong kho. Bạn có thể nạp thêm ở Tài liệu.')
    return ok(word)
  }
  if(path==='/ai/reverse-translation') {
    const {answer,sentence_id}=data as {answer:string;sentence_id:number}
    const ref=sentences.find(s=>s.id===sentence_id)
    return ok(await tutor('translation',{answer,reference:ref?.hanzi,prompt:ref?.meaning_vi}))
  }
  if(path==='/ai/examples') {
    const {item_type,item_id}=data as {item_type:string;item_id:number}
    const target=item_type==='word' ? words.find(w=>w.id===item_id)?.simplified : patterns.find(p=>p.id===item_id)?.pattern_formula
    const known=words.filter(w=>w.status && !['ignored','new'].includes(w.status)).slice(0,150).map(w=>w.simplified)
    const result=await tutor<{sentences:Sentence[]}>('examples',{target,known})
    const rows=result.sentences.slice(0,3).map((s,i)=>({...s,id:Date.now()+i,grammar_pattern_id:item_type==='pattern'?item_id:null,tiles:Array.from(s.hanzi)}))
    await mutate(s=>{ for(const row of rows) s.sentences[row.id]=row })
    return ok({sentences:rows})
  }
  if(path==='/ai/confusables' && !data) return ok([...catalog.pairs,...store.pairs])
  if(path==='/ai/confusables') {
    const ids=data as {word_a_id:number;word_b_id:number}
    const a=words.find(w=>w.id===ids.word_a_id)!.simplified
    const b=words.find(w=>w.id===ids.word_b_id)!.simplified
    const result=await tutor<Pair>('pair',{A:a,B:b})
    if(![result.cloze_a_hanzi,result.cloze_b_hanzi].every(v=>v.includes('___'))) throw new ApiError(502,'Hãy tạo lại câu điền khuyết.')
    const pair={...ids,...result,id:Date.now(),word_a:a,word_b:b,cloze_a_answer:a,cloze_b_answer:b,hsk_level:null}
    await mutate(s=>{s.pairs.push(pair)})
    return ok(pair)
  }
  if(path==='/ai/story/words') {
    const pool=words.filter(w=>w.meaning_vi && Number(w.hsk_level)>=4 && w.status!=='ignored')
    return ok({words:Array.from({length:Math.min(5,pool.length)},()=>pool.splice(Math.floor(Math.random()*pool.length),1)[0].simplified)})
  }
  if(path==='/ai/story') {
    if(!data) return ok(store.stories)
    const {target_words,text}=data as {target_words:string[];text:string}
    if(tutorActive()) {
      const grade=await tutor<StoryAttempt['feedback'] & {score:number}>('story',data)
      const story={id:Date.now(),created_at:new Date().toISOString(),text,target_words,score:grade.score,feedback:grade}
      await mutate(s=>{s.stories.unshift(story)})
      return ok(story)
    }
    const usage=target_words.map(word=>({word,correct:text.includes(word),feedback_vi:text.includes(word)?'Đã xuất hiện':'Chưa xuất hiện'}))
    const story={id:Date.now(),created_at:new Date().toISOString(),text,target_words,score:usage.filter(w=>w.correct).length*20,
      feedback:{usage,grammar_vi:'Bạn tự kiểm tra ngữ pháp với mẫu câu trong từ điển.',naturalness_vi:'Điểm chỉ tính số từ đã dùng.',rewrite_hanzi:''}}
    await mutate(s=>{s.stories.unshift(story)})
    return ok(story)
  }
  throw new ApiError(404,'Tính năng này cần kết nối máy chủ riêng.')
}