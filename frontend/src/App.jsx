// FRONTEND -> frontend/src/App.jsx  (complete file, replaces the old one)
import { useState } from 'react'
import { Navigate, NavLink, Route, Routes, Link, useLocation } from 'react-router-dom'
import { useApp } from './lib/store.jsx'
import { Icon } from './components/Icons.jsx'
import { Login, Cover, ChangePassword } from './pages/Auth.jsx'
import Dashboard from './pages/Dashboard.jsx'
import { Residents, ResidentForm, Moves, Incoming, IncomingForm } from './pages/Records.jsx'
import { Documents } from './pages/Documents.jsx'
import { Cases, Reports } from './pages/Services.jsx'
import { Backup, Users, UserForm, Units, Roles, Settings, Audit } from './pages/Admin.jsx'
import './minimal.css'
const SHOW_DEMO = import.meta.env.VITE_SHOW_DEMO === 'true'
const ALL = ['SUPER_ADMIN', 'SECTOR', 'CELL', 'VILLAGE']
const SERVE = ['SECTOR', 'CELL', 'VILLAGE']   // levels that serve residents
const ROLE_SHORT = { SUPER_ADMIN: 'Admin', SECTOR: 'Umurenge', CELL: 'Akagari', VILLAGE: 'Umudugudu' }

// [path, label, icon, roles, permission, group]
// Service levels work with residents; the super admin only monitors and controls.
const ITEMS = [
  ['/', 'Incamake', 'home', ALL, 0, 'main'],
  ['/abaturage', 'Abaturage', 'users', SERVE, 0, 'main'],
  ['/abinjiye', 'Abinjiye', 'userplus', SERVE, 0, 'main'],
  ['/kwimuka', 'Kwimuka', 'move', SERVE, 0, 'main'],
  ['/ibyangombwa', 'Ibyangombwa', 'doc', SERVE, 0, 'serv'],
  ['/ibibazo', 'Ibibazo', 'chat', SERVE, 0, 'serv'],
  ['/raporo', 'Raporo', 'chart', ['SECTOR', 'CELL'], 'report.view', 'serv'],
  ['/abakoresha', 'Abakoresha', 'user', ALL, 'users', 'ctrl'],
  ['/inzego', 'Inzego', 'building', ALL, 'units', 'ctrl'],
  ['/uburenganzira', 'Uburenganzira', 'shield', ALL, 'roles', 'ctrl'],
  ['/igenamiterere', 'Igenamiterere', 'sliders', ALL, 'settings', 'ctrl'],
  ['/audit', 'Ibikorwa', 'list', ALL, 'audit', 'ctrl'],
  ['/backup', 'Backup', 'backup', ALL, 'backup', 'ctrl'],
]

function Gate({ roles, perm, children }) {
  const { user, can } = useApp()
  return roles.includes(user.role) && (!perm || can(perm)) ? children : <Navigate to="/" replace />
}

function Shell() {
  const { user, loading, can, logout } = useApp()
  const { pathname } = useLocation()
  const [menu, setMenu] = useState(false)
  // The session is restored from the API cookie on page load, so wait for that before deciding.
  if (loading) return <div className="center"><p className="muted">Biraje…</p></div>
  if (!user) return <Navigate to="/injira" replace />
  // Accounts with a temporary password must choose a new one before anything else.
  if (user.mustChangePassword) return <Navigate to="/ijambo-ry-ibanga" replace />

  const visible = ITEMS.filter(i => i[3].includes(user.role) && (!i[4] || can(i[4])))
  const groups = [
    ['main', ''], ['serv', 'Serivisi'], ['ctrl', user.role === 'SUPER_ADMIN' ? 'Ubuyobozi' : 'Igenzura'],
  ].map(([k, label]) => [label, visible.filter(i => i[5] === k)]).filter(g => g[1].length)
  const current = [...visible].reverse().find(i => (i[0] === '/' ? pathname === '/' : pathname.startsWith(i[0])))
  const initials = user.name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
  const R = (path, roles, perm, el) => <Route path={path} element={<Gate roles={roles} perm={perm}>{el}</Gate>} />

  return (
    <div className={'app' + (menu ? ' menu-open' : '')}>
      <aside className="side" aria-label="Menyu y’ingenzi">
        <Link to="/" className="brand" onClick={() => setMenu(false)}>
          <span className="mark">U</span><span><b>UMC</b><small>Umurenge wa Gisozi</small></span>
        </Link>
        <nav>
          {groups.map(([label, items]) => (
            <div className="grp" key={label || 'main'}>
              {label && <p>{label}</p>}
              {items.map(i => (
                <NavLink key={i[0]} to={i[0]} end={i[0] === '/'} onClick={() => setMenu(false)}>
                  <Icon n={i[2]} size={17} /><span>{i[1]}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
      </aside>
      <div className="scrim" onClick={() => setMenu(false)} />

      <header className="top">
        <button className="burger" onClick={() => setMenu(true)} aria-label="Fungura menyu"><Icon n="menu" size={20} /></button>
        <h1>{current ? current[1] : 'UMC'}</h1>
        <div className="who">
          <span className="av" aria-hidden="true">{initials}</span>
          <span className="who-t"><b>{user.name}</b><small>{ROLE_SHORT[user.role]}{user.role !== 'SUPER_ADMIN' && ' · ' + user.unitName}</small></span>
          <button className="out" onClick={logout}><Icon n="out" size={16} /><span>Sohoka</span></button>
        </div>
      </header>

      <div className="app-main" role="main">
        <Routes>
          <Route index element={<Dashboard />} />
          {R('abaturage', SERVE, 0, <Residents />)}
          {R('abaturage/new', SERVE, 'resident.write', <ResidentForm />)}
          {R('abinjiye', SERVE, 0, <Incoming />)}
          {R('abinjiye/new', SERVE, 'move.write', <IncomingForm />)}
          {R('kwimuka', SERVE, 0, <Moves />)}
          {R('ibyangombwa', SERVE, 0, <Documents />)}
          {R('ibibazo', SERVE, 0, <Cases />)}
          {R('raporo', ['SECTOR', 'CELL'], 'report.view', <Reports />)}
          {R('abakoresha', ALL, 'users', <Users />)}
          {R('abakoresha/new', ALL, 'users', <UserForm />)}
          {R('inzego', ALL, 'units', <Units />)}
          {R('uburenganzira', ALL, 'roles', <Roles />)}
          {R('igenamiterere', ALL, 'settings', <Settings />)}
          {R('audit', ALL, 'audit', <Audit />)}
          {R('backup', ALL, 'backup', <Backup />)}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>

      <footer className="foot">
        <span>© {new Date().getFullYear()} UMC · Umurenge wa Gisozi</span>
        <span>Sisitemu y’imicungire y’abaturage</span>
      </footer>
    </div>
  )
}

export default function App() {
  const { toast } = useApp()
  return (
    <>
      <Routes>
        <Route path="/injira" element={<Login />} />
        <Route path="/ijambo-ry-ibanga" element={<ChangePassword />} />
        <Route path="/umc" element={<Cover />} />
        <Route path="/*" element={<Shell />} />
      </Routes>
      {toast && <div className={'toast ' + (toast.tone === 'bad' ? 'bad' : '')} role="status">{toast.m}</div>}
    </>
  )
}