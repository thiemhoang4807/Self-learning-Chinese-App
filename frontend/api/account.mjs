import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto'
import { promisify } from 'node:util'
import { get, put, BlobPreconditionFailedError } from '@vercel/blob'

const derive = promisify(scrypt)
const digest = value => createHash('sha256').update(value).digest('hex')
const passwordKey = (password, salt) => derive(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 ** 2 })
const ttl = 30 * 86400
const cookie = '__Host-study'
const authAttempts = new Map()
const namePattern = /^[a-z0-9][a-z0-9_.-]{2,31}$/
const unauthorized = 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại để đồng bộ.'
const invalid = 'Tên đăng nhập hoặc mật khẩu chưa đúng.'
const limited = 'Bạn đã thử nhiều lần. Hãy chờ một phút rồi thử lại.'

function throttle(ip) {
  const now = Date.now()
  if (authAttempts.size > 4096) authAttempts.clear()
  const attempt = authAttempts.get(ip)
  if (!attempt || attempt.until < now) authAttempts.set(ip, { count: 1, until: now + 60000 })
  else return ++attempt.count > 12
}

// Compressed private GET responses can return W/"…". Blob conditional PUT
// expects the quoted storage ETag from the same read, without the weak prefix.
// Never fetch it separately after reading the body, which could lose a concurrent edit.
export function storageTag(etag) {
  if (!etag) throw new Error('Missing Blob ETag')
  return etag.replace(/^W\//, '')
}

const storage = {
  async load(path) {
    const result = await get(path, { access: 'private', useCache: false })
    if (!result) return null
    return { data: await new Response(result.stream).json(), etag: storageTag(result.blob.etag) }
  },
  async store(path, data, etag) {
    await put(path, JSON.stringify(data), {
      access: 'private', contentType: 'application/json', addRandomSuffix: false,
      ...(etag ? { ifMatch: etag, allowOverwrite: true } : { allowOverwrite: false }),
    })
  },
}

function validSnapshot(value) {
  return value?.format === 'hoc-trung-web-v1' && Array.isArray(value.data?.reviews) &&
    value.journal?.days && typeof value.data.cards === 'object' && typeof value.sessions === 'string'
}

export function accountHandler(db) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'private, no-store')
    const reply = (status, detail) => res.status(status).json({ detail })
    const setCookie = token => res.setHeader('Set-Cookie',
      cookie + '=' + token + '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=' + (token ? ttl : 0))
    if (req.method !== 'POST' || req.headers['content-type']?.split(';')[0] !== 'application/json' ||
        req.headers['x-study-client'] !== '1' || (req.headers.origin && req.headers.origin !== 'https://' + req.headers.host &&
        !(process.env.VERCEL !== '1' && req.headers.origin === 'http://' + req.headers.host))) return reply(403, 'Yêu cầu không hợp lệ.')
    try {
      const { action, name, password, version, snapshot } = req.body || {}
      const register = action === 'register'
      const auth = register || action === 'login'
      const session = req.headers.cookie?.split(/;\s*/).find(c => c.startsWith(cookie + '='))?.slice(cookie.length + 1) || ''
      const [user, token] = auth ? [String(name).trim().toLowerCase(), ''] : session.split(':')
      if (auth) {
        if (throttle(req.headers['x-vercel-forwarded-for'] || req.headers['x-real-ip'] || 'local')) return reply(429, limited)
        if (typeof name !== 'string' || !namePattern.test(user) || typeof password !== 'string' ||
            password.length < 10 || password.length > 128) return reply(400, 'Kiểm tra tên đăng nhập và mật khẩu (10–128 ký tự).')
      } else if (!namePattern.test(user) || !token || name !== user) return reply(401, unauthorized)
      if (action === 'save' || register) {
        if (!validSnapshot(snapshot)) return reply(400, 'Dữ liệu học không hợp lệ.')
        if (Buffer.byteLength(JSON.stringify(snapshot)) > 3500000) return reply(413, 'Dữ liệu vượt 3,5 MB. Hãy tải bản sao lưu về máy.')
      }

      const path = 'v1/' + digest(user) + '.json'
      const existing = await db.load(path)
      const profile = existing?.data
      const now = Date.now()
      const sessions = (profile?.sessions ?? []).filter(item => item.expires > now)
      if (auth) {
        if (profile?.failures?.until > now && profile.failures.count >= 8) return reply(429, limited)
        const salt = profile?.salt ?? randomBytes(16).toString('hex')
        const key = await passwordKey(password, salt)
        if (register && existing) return reply(409, 'Tên này đã có người dùng. Hãy đăng nhập hoặc chọn tên khác.')
        if (!register && (!profile || !timingSafeEqual(key, Buffer.from(profile.key, 'hex')))) {
          if (profile) {
            const failures = profile.failures?.until > now ? profile.failures : { count: 0, until: now + 60000 }
            failures.count++
            await db.store(path, { ...profile, failures }, existing.etag)
          }
          return reply(401, invalid)
        }
        const secret = randomBytes(32).toString('hex')
        sessions.push({ hash: digest(secret), expires: now + ttl * 1000 })
        const data = profile ?? { key: key.toString('hex'), salt, version: 1, snapshot }
        await db.store(path, { ...data, sessions: sessions.slice(-10), failures: null }, existing?.etag)
        setCookie(user + ':' + secret)
        return res.json({ name: user, version: data.version, snapshot: data.snapshot })
      }

      const hash = digest(token)
      if (!profile || !sessions.some(s => s.hash === hash)) return reply(401, unauthorized)
      if (action === 'logout') {
        await db.store(path, { ...profile, sessions: sessions.filter(s => s.hash !== hash) }, existing.etag)
        setCookie('')
        return res.json({ loggedOut: true })
      }
      if (action === 'load') return res.json({ name: user, version: profile.version,
        snapshot: version === profile.version ? undefined : profile.snapshot })
      if (action !== 'save') return reply(400, 'Yêu cầu không hợp lệ.')
      if (version !== profile.version) return reply(409, 'Thiết bị khác vừa lưu tiến độ mới.')
      await db.store(path, { ...profile, version: version + 1, sessions, snapshot }, existing.etag)
      return res.json({ name: user, version: version + 1 })
    } catch (error) {
      if (error instanceof BlobPreconditionFailedError || /already exists/i.test(error.message)) {
        return reply(409, 'Dữ liệu vừa thay đổi. Hãy thử lại.')
      }
      console.error('Account storage unavailable', error.name)
      return reply(503, 'Chưa kết nối được kho tiến độ. Hãy thử lại sau.')
    }
  }
}
export default accountHandler(storage)
