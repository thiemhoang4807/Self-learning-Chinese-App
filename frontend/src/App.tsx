import { useEffect, lazy, Suspense } from 'react'
import { BookOpenText, ChartNoAxesColumn, FolderOpen, House, Moon, Sun, BookMarked, Brush, Flame, Zap } from 'lucide-react'
import { Link, NavLink, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { ExperienceProvider, useExperience } from './components/Experience'
import { Button, Loading } from './components/ui'
import { useJournal } from './hooks/useJournal'
import panda from './art/panda.svg'
import { Account } from './components/Account'
import { browserEdition } from './lib/tutor'
import { Home } from './pages/Home'
import { Study } from './pages/Study'
import { Passive } from './pages/Passive'
import { Ingest } from './pages/Ingest'
import { Tools } from './pages/Tools'
import { Vault } from './pages/Vault'
import { Progress } from './pages/Progress'
import { Match } from './pages/Match'

const Writing = lazy(() => import('./pages/Writing'))
const navigation = [
  { route: '/', label: 'Hôm nay', short: 'Hôm nay', icon: House },
  { route: '/luyen-viet', label: 'Luyện viết', short: 'Viết', icon: Brush },
  { route: '/luyen-hsk', label: 'Luyện HSK', short: 'HSK', icon: BookOpenText },
  { route: '/tu-dien', label: 'Từ điển', short: 'Từ điển', icon: BookMarked },
  { route: '/tai-lieu', label: 'Tài liệu', short: 'Tài liệu', icon: FolderOpen },
  { route: '/tien-do', label: 'Tiến độ', short: 'Tiến độ', icon: ChartNoAxesColumn },
]

function Layout() {
  const { preferences, toggleTheme } = useExperience()
  const { pathname } = useLocation()
  const study = ['/hoc', '/nghe', '/ghep-doi'].includes(pathname)
  const themeLabel = preferences.theme === 'dark' ? 'Dùng giao diện sáng' : 'Dùng giao diện tối'
  const { total, streak } = useJournal()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])

  return <div className="app-layout">
    <a className="skip-link" href="#main">Đến nội dung</a>
    <header className="topbar"><div className="bar-inner">
      <Link className="brand" to="/"><img src={panda} alt="" width="43" height="43" />Học Trung</Link>
      <nav className="nav-list" aria-label="Điều hướng chính">
        {navigation.map(({ route, label, short, icon: Icon }) => <NavLink
          className={({ isActive }) => isActive || (study && route === '/') ? 'nav-link active' : 'nav-link'}
          key={route} to={route} aria-label={label} end={route === '/'}>
          <Icon size={19} aria-hidden="true" /><span className="wide-label">{label}</span><span className="tiny-label">{short}</span>
        </NavLink>)}
      </nav>
      <div className="stats">
        <Link to="/tien-do" title="Số ngày học liên tiếp" aria-label={streak + ' ngày học liên tiếp'}><Flame size={22} fill="#ff922c" color="#ff782d" />{streak}</Link>
        <Link to="/tien-do" title="Tổng điểm kinh nghiệm"><Zap size={20} fill="#ffca24" color="#eca417" />{total.toLocaleString('vi-VN')} XP</Link>
        <Button className="icon-button" variant="quiet" aria-label={themeLabel} title={themeLabel} onClick={toggleTheme}>
          {preferences.theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
        </Button>
        {browserEdition && <Account />}
      </div>
    </div></header>
    <main className={'main-content' + (study ? ' main-study' : '')} id="main"><Outlet /></main>
  </div>
}

export default function App() {
  return <ExperienceProvider>
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="luyen-viet" element={<Suspense fallback={<Loading />}><Writing /></Suspense>} />
        <Route path="ghep-doi" element={<Match />} />
        <Route path="hoc" element={<Study />} />
        <Route path="nghe" element={<Passive />} />
        <Route path="tai-lieu" element={<Ingest />} />
        <Route path="luyen-hsk/*" element={<Tools />} />
        <Route path="tu-dien" element={<Vault />} />
        <Route path="tien-do" element={<Progress />} />
        <Route path="*" element={<div className="panel"><h1>Không tìm thấy trang</h1><Link className="text-link" to="/">Về Học hôm nay</Link></div>} />
      </Route>
    </Routes>
  </ExperienceProvider>
}