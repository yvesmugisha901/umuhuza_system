import { Navigate, NavLink, Route, Routes, Link, useLocation } from 'react-router-dom'
import { useApp, ROLE_LABEL } from './lib/store.jsx'
import { Login, Cover, UseCases } from './pages/Auth.jsx'
import Dashboard from './pages/Dashboard.jsx'
import { Residents, ResidentForm, Moves, Incoming, IncomingForm } from './pages/Records.jsx'
import { Documents, Cases, Reports } from './pages/Services.jsx'
import { Backup, Users, UserForm, Units, Roles, Settings, Audit } from './pages/Admin.jsx'

const NAV = [['/', 'Incamake'], ['/abaturage', 'Abaturage'], ['/kwimuka', 'Kwimuka']]
const SERVICES = [['/abinjiye', 'Abinjiye mu midugudu'], ['/ibyangombwa', 'Ibyangombwa'], ['/ibibazo', 'Ibibazo'], ['/raporo', 'Raporo', 'report.view']]
const ADMIN = [['/backup', 'Backup & Restore', 'backup'], ['/abakoresha', 'Abakoresha', 'users'], ['/inzego', 'Inzego (Units)', 'units'], ['/uburenganzira', 'Uburenganzira', 'roles'], ['/igenamiterere', 'Igenamiterere', 'settings'], ['/audit', 'Audit log', 'audit']]

function Gate({ perm, children }) { const { can } = useApp(); return can(perm) ? children : <Navigate to="/" replace /> }
function Shell() {
  const { user, can, logout, unit, toast } = useApp()
  const { pathname } = useLocation()
  if (!user) return <Navigate to="/injira" replace />
  const adm = ADMIN.filter(n => can(n[2])), services = SERVICES.filter(n => !n[2] || can(n[2]))
  const link = n => <NavLink key={n[0]} to={n[0]} end={n[0] === '/'}>{n[1]}</NavLink>
  const inServices = services.some(n => pathname.startsWith(n[0]))
  const inAdmin = adm.some(n => pathname.startsWith(n[0]))
  const R = (p, perm, el) => <Route path={p} element={perm ? <Gate perm={perm}>{el}</Gate> : el} />
  return (
    <div className="shell">
      <aside>
        <div className="brand"><div className="logo">UMC</div><span><b>UMC</b><small>{unit('gisozi').name}</small></span></div>
        <nav aria-label="Ibyiciro by'ingenzi">{NAV.map(link)}
          {services.length > 0 && <details className="nav-group" open={inServices}>
            <summary>Serivisi</summary><div className="nav-children">{services.map(link)}</div>
          </details>}
          {adm.length > 0 && <details className="nav-group" open={inAdmin}>
            <summary>{user.role === 'SUPER_ADMIN' ? 'Ubuyobozi' : 'Igenzura'}</summary><div className="nav-children">{adm.map(link)}</div>
          </details>}
        </nav>
        <div className="me"><div className="profile"><small>Konti</small><b>{user.name}</b><span>{ROLE_LABEL[user.role]} · {unit(user.unitId).name}</span></div><button onClick={logout}>Sohoka</button></div>
      </aside>
      <main>
        <Routes>
          <Route index element={<Dashboard />} />
          {R('abaturage', 0, <Residents />)}{R('abaturage/new', 'resident.write', <ResidentForm />)}
          {R('kwimuka', 0, <Moves />)}{R('abinjiye', 0, <Incoming />)}{R('abinjiye/new', 'move.write', <IncomingForm />)}
          {R('ibyangombwa', 0, <Documents />)}{R('ibibazo', 0, <Cases />)}{R('raporo', 'report.view', <Reports />)}
          {R('backup', 'backup', <Backup />)}{R('abakoresha', 'users', <Users />)}{R('abakoresha/new', 'users', <UserForm />)}
          {R('inzego', 'units', <Units />)}{R('uburenganzira', 'roles', <Roles />)}{R('igenamiterere', 'settings', <Settings />)}{R('audit', 'audit', <Audit />)}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>)
}
export default function App() {
  const { toast } = useApp()
  return (<><Routes><Route path="/injira" element={<Login />} /><Route path="/umc" element={<Cover />} /><Route path="/use-cases" element={<UseCases />} /><Route path="/*" element={<Shell />} /></Routes>
    {toast && <div className={'toast ' + (toast.tone === 'bad' ? 'bad' : '')} role="status">{toast.m}</div>}</>)
}
