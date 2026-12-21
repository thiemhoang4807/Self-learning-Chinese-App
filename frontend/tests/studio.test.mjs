import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { moduleUrl } from './load-module.mjs'

const { characters, daily, starters, writingUrl } = await import(await moduleUrl('lib/hanzi.ts'))
const { earn, emptyJournal, summarize, weekOf } = await import(await moduleUrl('lib/activity.ts', { './profile': await moduleUrl('lib/profile.ts') }))
const catalog = JSON.parse(readFileSync(new URL('../src/browser/catalog.json', import.meta.url)))

test('deduplicates Han characters and discards punctuation, latin letters and digits', () => {
  assert.deepEqual(characters('Hello! 学习，学你 12 好'), ['学','习','你','好'])
  assert.deepEqual(characters('abc'), [])
  assert.equal(decodeURIComponent(writingUrl('一 一天')), '/luyen-viet?chu=一天')
})

test('daily character and week start follow the local calendar', () => {
  const monday = new Date(2026,11,21)
  assert.equal(weekOf(monday)[0], '2026-12-21')
  assert.equal(weekOf(new Date(2027,0,3))[0], '2026-12-28')
  assert.equal(daily(monday),daily(new Date(2026,11,21,23,59)))
  assert.notEqual(daily(monday),daily(new Date(2026,11,22)))
})

test('points survive a missed day, repeat writing counts and best combo never decreases', () => {
  const monday = new Date(2026,11,21)
  let state=emptyJournal()
  for(let i=0;i<8;i++) state=earn(state,monday,'cards')
  state=earn(state,monday,'writing','中')
  assert.equal(summarize(state,monday).today,50)
  const tomorrow=new Date(2026,11,22)
  assert.equal(summarize(state,tomorrow).streak,1)
  state=earn(state,tomorrow,'writing','中')
  state=earn(state,tomorrow,'pairs',undefined,4)
  state=earn(state,tomorrow,'pairs',undefined,1)
  assert.equal(summarize(state,tomorrow).streak,2)
  assert.equal(state.best,4)
  assert.equal(state.characters['中'],2)
  const later=summarize(state,new Date(2026,11,24))
  assert.equal(later.streak,0)
  assert.equal(later.today,0)
  assert.equal(later.total,90)
})

test('every catalog character and daily prompt has complete local stroke data', () => {
  const glyphs=new Set([...catalog.characters.map(c=>c.char),...starters.map(s=>s[0])])
  for(const c of glyphs) {
    const data=JSON.parse(readFileSync(new URL('../node_modules/hanzi-writer-data/'+c+'.json',import.meta.url)))
    assert.ok(data.strokes.length>0,c)
    assert.equal(data.strokes.length,data.medians.length,c)
    assert.ok(data.medians.every(line=>line.length>=2),c)
  }
})

test('all introductory HSK cards have Vietnamese definitions and no personal state', () => {
  assert.ok(catalog.words.length>2400)
  for(const word of catalog.words) {
    if (word.hsk_level && word.hsk_level <= 3) assert.ok(word.meaning_vi.trim(),word.simplified)
    assert.equal(word.status,null)
  }
})

const study=await import(await moduleUrl('browser/study.ts', {
  './catalog.json':'data:text/javascript;base64,'+Buffer.from('export default '+JSON.stringify(catalog)).toString('base64'),
  '../lib/api':await moduleUrl('lib/api.ts'),
  'ts-fsrs':import.meta.resolve('ts-fsrs'),
}))
test('web FSRS deduplicates retries, preserves reviews across archive and respects filters', () => {
  const db={cards:{},sources:[],reviews:[],words:{},patterns:{},sentences:{},pairs:[]}
  const query=new URLSearchParams('size=8&mode=flashcard&hsk_level=1')
  const {cards}=study.session(db,query)
  assert.equal(cards.length,8)
  const id=cards[0].id
  const input={rating:3,drill_mode:'flashcard',response_ms:3200,review_token:'same-token'}
  study.rate(db,id,input)
  study.rate(db,id,input)
  assert.equal(db.reviews.length,1)
  assert.equal(db.cards[id].schedule.reps,1)
  db.cards[id].ignored=true
  assert.ok(!study.session(db,query).cards.some(c=>c.id===id))
  study.enqueue(db,id)
  assert.equal(db.cards[id].schedule.reps,1)
  assert.equal(study.session(db,new URLSearchParams('leeches=true')).cards.length,0)
  for (const mode of ['mixed','reverse','cloze','listening','confusable','reorder']) {
    const round=study.session(db,new URLSearchParams({mode,size:8})).cards
    assert.equal(round.length,8)
    if(mode!=='mixed') assert.ok(round.every(c=>c.mode===mode))
  }
})