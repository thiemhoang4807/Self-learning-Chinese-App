import { test } from 'node:test'
import assert from 'node:assert/strict'
import { moduleUrl } from './load-module.mjs'
import { accountHandler, storageTag } from '../api/account.mjs'

const rounds = await import(await moduleUrl('lib/practice.ts', { './profile': await moduleUrl('lib/profile.ts') }))
const start = () => rounds.begin('/hoc?size=3', 'Ôn', [{ id: 12 }, { id: 15 }, { id: 21 }])

test('skip all, return to the first deferred card, preserve draft without revealing the solution', () => {
  let round = start()
  round.drafts[0] = { ...rounds.clearDraft(), input: '中', revealed: true }
  for (let i = 0; i < 3; i++) round = rounds.advance(round, 0)
  assert.equal(round.index, 3)
  assert.deepEqual(rounds.stats(round), { done: 0, skipped: 3 })
  round = rounds.repeatSkipped(round)
  assert.equal(round.index, 0)
  assert.equal(round.drafts[0].input, '中')
  assert.equal(round.drafts[0].revealed, false)
})

test('out of order answers wrap to unfinished cards and never credit a rated card twice', () => {
  let round = rounds.advance({ ...start(), index: 2 }, 4)
  assert.equal(round.index, 0)
  round = rounds.advance(rounds.advance(round, 0), 2)
  assert.deepEqual(rounds.stats(round), { done: 2, skipped: 1 })
  round = rounds.advance(rounds.repeatSkipped(round), 3)
  assert.equal(round.index, 3)
  assert.deepEqual(round.marks, [3, 2, 4])
  assert.deepEqual(rounds.advance({ ...round, index: 1 }, 1).marks, round.marks)
})

test('conditional writes use the original quoted ETag for compressed and uncompressed reads', () => {
  assert.equal(storageTag('W/"abc123"'), '"abc123"')
  assert.equal(storageTag('"abc123"'), '"abc123"')
  assert.throws(() => storageTag(''))
})

function client() {
  const records = new Map()
  const api = accountHandler({
    load: async path => structuredClone(records.get(path)),
    store: async (path, data, etag) => {
      assert.equal(records.get(path)?.etag, etag)
      records.set(path, { data, etag: String(records.size + 1) })
    },
  })
  return async (body, cookie = '', origin = 'https://study.example') => {
    const result = { code: 200 }
    await api({ body, method: 'POST', headers: { origin, host: 'study.example', cookie,
      'content-type': 'application/json', 'x-study-client': '1' } }, {
      status(code) { result.code = code; return this },
      setHeader(key, value) { if (key === 'Set-Cookie') result.cookie = value },
      json(data) { result.data = data },
    })
    return result
  }
}
test('private profiles reject foreign requests, isolate sessions, reject stale saves and revoke on logout', async () => {
  const post = client()
  const creds = { name: 'learner.a', password: crypto.randomUUID() }
  const snapshot = { format: 'hoc-trung-web-v1', data: { reviews: [], cards: {} }, journal: { days: {} }, sessions: '' }
  const registration = { ...creds, action: 'register', snapshot }
  assert.equal((await post(registration, '', 'https://other.example')).code, 403)
  const created = await post(registration)
  assert.match(created.cookie, /Secure; HttpOnly; SameSite=Lax/)
  assert.deepEqual(Object.keys(created.data).sort(), ['name', 'snapshot', 'version'])
  const cookie = created.cookie.split(';')[0]
  assert.equal((await post({ ...creds, action: 'login', password: crypto.randomUUID() })).code, 401)
  const load = { name: creds.name, action: 'load' }
  assert.equal((await post(load)).code, 401)
  assert.equal((await post({ ...load, name: 'learner.b' }, cookie)).code, 401)
  const save = { ...load, action: 'save', version: 1, snapshot: { ...snapshot, sessions: '[]' } }
  assert.equal((await post(save, cookie)).data.version, 2)
  assert.equal((await post(save, cookie)).code, 409)
  const second = await post({ ...creds, action: 'login' })
  assert.equal(second.data.snapshot.sessions, '[]')
  await post({ ...load, action: 'logout' }, cookie)
  assert.equal((await post(load, cookie)).code, 401)
  assert.equal((await post(load, second.cookie.split(';')[0])).code, 200)
})
