import { createPortal } from 'react-dom'
import { useState, useSyncExternalStore, type FormEvent } from 'react'
import { Cloud, CircleCheck, CloudOff, Eye, EyeOff, LogOut, RefreshCw, UserRound } from 'lucide-react'
import { authenticate, current, logout, reason, refresh, resolveConflict, subscribe } from '../browser/sync'
import { learner } from '../lib/profile'
import { Modal } from './Modal'
import { Button, ErrorNotice } from './ui'

const statuses = {
  guest: 'Học khách', pending: 'Chờ đồng bộ', saving: 'Đang lưu…', saved: 'Đã đồng bộ',
  offline: 'Chưa đồng bộ', expired: 'Cần đăng nhập lại', conflict: 'Có hai bản lưu',
}

export function Account({ panel = false }: { panel?: boolean }) {
  const state = useSyncExternalStore(subscribe, current)
  const [open, setOpen] = useState(false)
  const [register, setRegister] = useState(false)
  const [copy, setCopy] = useState(true)
  const [shown, setShown] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const warning = ['expired', 'offline', 'conflict'].includes(state)
  const Icon = !learner ? UserRound : warning ? CloudOff : state === 'saved' ? CircleCheck : Cloud
  const label = learner ? learner + ' · ' + statuses[state] : 'Đăng nhập'
  const signIn = !learner || state === 'expired'

  function reset() { setError(''); setShown(false); setRegister(false) }
  async function perform(work: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setError('')
    try { await work() }
    catch (e) { setError(e instanceof Error ? e.message : 'Vui lòng thử lại.') }
    finally { setBusy(false) }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const password = String(form.get('password'))
    if (register && password !== form.get('confirm')) return setError('Hai mật khẩu chưa khớp.')
    void perform(() => authenticate(learner || String(form.get('username')), password, register, copy))
  }

  return <>
    {panel ? <div className="panel account-panel">
      <Icon size={26} /><div><h2>{learner || 'Lưu tiến độ trên nhiều thiết bị'}</h2>
      <p>{learner ? statuses[state] + (reason() ? ' · ' + reason() : '') :
        'Bạn đang học khách. Đăng ký để mang lịch ôn, XP và bài đang học sang máy khác.'}</p></div>
      <Button onClick={() => setOpen(true)} variant="primary">{learner ? 'Tài khoản' : 'Đăng nhập'}</Button>
    </div> : <Button className={'account-button' + (warning ? ' sync-warning' : '')} onClick={() => setOpen(true)}
      aria-label={label} title={label}><Icon size={19} /><span>{learner || 'Đăng nhập'}</span></Button>}
    {open && createPortal(<Modal title={signIn ? register ? 'Tạo tài khoản' : learner ? 'Đăng nhập lại' : 'Đăng nhập' : 'Tài khoản của bạn'}
        busy={busy} onClose={() => { setOpen(false); reset() }}>
      {signIn ? <form className="page-stack account-form" onSubmit={submit}>
        <p>{register ? 'Dùng tên và mật khẩu này để học tiếp trên điện thoại hoặc máy tính.' :
          learner ? 'Bài học trên máy sẽ được giữ trong lúc bạn đăng nhập lại.' :
          'Học tiếp từ lần trước với lịch ôn, từ vựng, chữ đã viết và XP của bạn.'}</p>
        <label>Tên đăng nhập<input name="username" defaultValue={learner} readOnly={!!learner} autoComplete="username" required
          autoCapitalize="none" spellCheck={false} minLength={3} maxLength={32} pattern="[a-zA-Z0-9][a-zA-Z0-9_.\-]{2,31}"
          placeholder="Ví dụ minhanh" title="3–32 ký tự, bắt đầu bằng chữ không dấu hoặc số" /></label>
        {register && <small>3–32 ký tự. Dùng chữ không dấu, số, dấu chấm, gạch dưới hoặc gạch ngang.</small>}
        <label>Mật khẩu<span className="password-field">
          <input name="password" type={shown ? 'text' : 'password'} minLength={10} maxLength={128} required
            placeholder="Từ 10 ký tự" autoComplete={register ? 'new-password' : 'current-password'} />
          <Button variant="quiet" className="icon-button" aria-label={shown ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            onClick={() => setShown(v => !v)}>{shown ? <EyeOff size={18} /> : <Eye size={18} />}</Button>
        </span></label>
        {register && <>
          <label>Nhập lại mật khẩu<input name="confirm" type="password" autoComplete="new-password" required /></label>
          <label className="copy-progress"><input type="checkbox" checked={copy} onChange={e => setCopy(e.target.checked)} />
            Sao chép tiến độ và tài liệu học khách trên máy này vào tài khoản mới</label>
          <small>Hãy lưu mật khẩu. Hiện chưa có khôi phục qua email.</small>
        </>}
        <ErrorNotice message={error} />
        <Button type="submit" disabled={busy} variant="primary">{busy ? 'Đang kết nối…' : register ? 'Tạo tài khoản' : 'Đăng nhập'}</Button>
        {!learner && <Button variant="quiet" disabled={busy} onClick={() => { reset(); setRegister(!register) }}>
          {register ? 'Đã có tài khoản? Đăng nhập' : 'Chưa có tài khoản? Đăng ký'}</Button>}
      </form> : <div className="page-stack">
        <h3>{learner}</h3>
        <p role="status" className="info-strip">{statuses[state]} {reason()}</p>
        {state === 'conflict' ? <>
          <p>Chọn tiến độ muốn giữ. Bản còn lại sẽ được tải xuống để bạn có thể khôi phục ở trang Tiến độ.</p>
          <Button disabled={busy} onClick={() => void perform(() => resolveConflict(true))}>Dùng bản trên đám mây</Button>
          <Button disabled={busy} onClick={() => void perform(() => resolveConflict(false))}>Dùng bản trên máy này</Button>
        </> : <>
          <p>Tự lưu sau khi học. Khi đổi thiết bị, chờ báo đã đồng bộ rồi mở lại trang trên máy kia.</p>
          <Button disabled={busy} onClick={() => void perform(() => refresh())}><RefreshCw size={17} />Đồng bộ ngay</Button>
        </>}
        <ErrorNotice message={error} />
        <Button disabled={busy} variant="quiet" onClick={() => void perform(logout)}><LogOut size={17} />Đăng xuất</Button>
      </div>}
    </Modal>, document.body)}
  </>
}
