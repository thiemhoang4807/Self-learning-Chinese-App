import { changedLocally, practiceKey, scoped } from '../lib/profile'
import { get, set, update } from 'idb-keyval'
import { z } from 'zod'
import type { RequestOptions } from '../lib/api'
import { ApiError } from '../lib/api'
import { journal, saveJournal } from '../lib/activity'

const id = z.number().int().positive()
const count = z.number().int().nonnegative()
const text = z.string()
const level = id.max(5).nullable()
const time = z.iso.datetime()
const dict = <T extends z.ZodType>(schema:T) => z.record(z.string().regex(/^\d+$/),schema)
const word = z.object({
  id, simplified:text.min(1), traditional:text.nullable(), pinyin:text, han_viet:text, meaning_vi:text, pos:text,
  hsk_level:level, mnemonic_vi:text, usage_note_vi:text,
})
const source = z.object({ id, title:text, summary_note:text, created_at:time, source_type:z.enum(['text','paste']),
  pattern_count:count, sentence_count:count, word_count:count, words:z.array(id) })
const history = z.object({
  id, text, target_words:z.array(text), score:count.max(100), created_at:time,
  feedback:z.object({usage:z.array(z.object({word:text,correct:z.boolean(),feedback_vi:text})),
    grammar_vi:text, naturalness_vi:text, rewrite_hanzi:text}),
})
const schedule = z.object({ due:time, stability:z.number().nonnegative(), difficulty:z.number().nonnegative(),
  scheduled_days:count, learning_steps:count, reps:count, lapses:count, state:z.union([z.literal(0),z.literal(1),z.literal(2),z.literal(3)]),
  last_review:time.optional() })
const pair = z.object({id,word_a_id:id,word_b_id:id,word_a:text,word_b:text,diff_explanation_vi:text,cloze_a_hanzi:text,cloze_b_hanzi:text,cloze_a_answer:text,cloze_b_answer:text,hsk_level:level})
const schema = z.object({
  pairs:z.array(pair).default([]),
  words:dict(word),
  patterns:dict(z.object({id, pattern_formula:text, title_vi:text, explanation_vi:text, hsk_level:level, structure_notes_vi:text})),
  sentences:dict(z.object({id, hanzi:text, pinyin:text, meaning_vi:text, grammar_pattern_id:id.nullable(), tiles:z.array(text)})),
  cards:dict(z.object({ schedule:schedule.optional(), wrong:count, ignored:z.boolean() })),
  reviews:z.array(z.object({ token:text, id, rating:id.max(4), time, mode:text, ms:count })),
  sources:z.array(source), stories:z.array(history),
  preferences:z.object({theme:z.enum(['light','dark']), pinyin:z.boolean()}).nullable(),
})
export const backupSchema = z.object({
  format:z.literal('hoc-trung-web-v1'), data:schema,
  journal:z.object({
    goal:id, best:count, characters:z.record(z.string().regex(/^\p{Script=Han}$/u),count),
    days:z.record(z.string().regex(/^\d{4}-\d{2}-\d{2}$/),z.object({cards:count,writing:count,pairs:count,listening:count})),
  }),
})
export type Store = z.infer<typeof schema>
export function emptyStore(): Store {
  return { pairs:[],words:{}, patterns:{}, sentences:{}, cards:{}, sources:[], stories:[], reviews:[], preferences:null }
}
export const format = 'hoc-trung-web-v1'
const key = scoped(format)
export const read = async () => (await get<Store>(key)) ?? emptyStore()

// Serialize read/modify/write in a single IndexedDB transaction, including across tabs.
export async function mutate<T>(change: (store: Store) => T) {
  let result!: T
  let dirty = false
  await update<Store>(key, old => {
    const data = old ?? emptyStore()
    const before = JSON.stringify(data)
    result = change(data)
    dirty = before !== JSON.stringify(data)
    return data
  })
  if (dirty) changedLocally()
  return result
}

export async function backup(path:string, options:RequestOptions) {
  if (path === '/backup/export') return Response.json({ format, data:await read(), journal:journal() })
  const file = (options.body as FormData).get('file')
  if (!(file instanceof File) || file.size > 32*1024*1024) throw new ApiError(422,'Chọn tệp sao lưu web tối đa 32 MB.')
  let parsed
  try { parsed = backupSchema.parse(JSON.parse(await file.text())) }
  catch { throw new ApiError(422,'Tệp không hợp lệ. Hãy chọn bản sao lưu JSON từ phiên bản web Học Trung.') }
  const { data } = parsed
  await set(key,data)
  localStorage.removeItem(scoped(practiceKey))
  saveJournal(parsed.journal)
  return Response.json({words_created:Object.keys(data.words).length,words_updated:0,sources_created:data.sources.length,
    sources_updated:0,cards_created:Object.keys(data.cards).length,cards_updated:0,reviews_added:data.reviews.length,
    stories_added:data.stories.length,preferences:data.preferences || {theme:'light',pinyin:false},message:'Đã khôi phục bản sao lưu web.'})
}