import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useApp, USE, DEMO_PASSWORD } from '../lib/store.jsx'
import { Card } from '../components/ui.jsx'
import { Icon } from '../components/Icons.jsx'
import './auth.css'

const DEMO = [['Super Admin', '0788000001'], ['Umurenge', '0788000002'], ['Akagari', '0788000003'], ['Umudugudu', '0788000004'], ['Isibo', '0788210000']]

/* ---------- logo (tone="dark": navy tile for light backgrounds, "light": white tile for navy) ---------- */
export function LogoMark({ size = 48, tone = 'dark' }) {
  const light = tone === 'light'
  const tile = light ? '#FFFFFF' : '#14284B', roof = light ? '#14284B' : '#FFFFFF'
  const people = [[36, light ? '#1558B8' : '#4C8DF6'], [60, '#FFC400'], [84, light ? '#1FA043' : '#2FB457']]
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label="UMC" focusable="false">
      <rect width="120" height="120" rx="28" fill={tile} />
      <path d="M24 44 L60 16 L96 44" fill="none" stroke={roof} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M38 57 L60 40 L82 57" fill="none" stroke={roof} strokeOpacity=".6" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
      {people.map(([x, c]) => <g key={x} fill={c}><circle cx={x} cy="80" r="6.5" /><path d={`M${x - 11} 104 V100 a11 11 0 0 1 22 0 V104 Z`} /></g>)}
    </svg>
  )
}

const POINTS = [
  ['doc', 'Ibyangombwa', 'Saba, emeza kandi utange ibyangombwa mu nzego zose.'],
  ['chat', 'Ibibazo by’abaturage', 'Bikurikiranwe kuva ku Isibo kugeza bikemutse.'],
  ['shield', 'Umutekano w’amakuru', 'Buri wese abona gusa amakuru y’urwego rwe.'],
]

/* shared layout for Login and ChangePassword */
function AuthShell({ children }) {
  return (
    <div className="lg">
      <aside className="lg-brand">
        <div className="lg-brand-top">
          <LogoMark size={52} tone="light" />
          <div><b>UMC</b><small>Umurenge wa Gisozi</small></div>
        </div>
        <div className="lg-hero">
          <h2>Ubuyobozi bwegereye abaturage</h2>
          <p>Sisitemu ihuza Isibo, Umudugudu, Akagari n’Umurenge kugira ngo abaturage bakemurirwe ibibazo kandi babone ibyangombwa vuba.</p>
          <ul>
            {POINTS.map(([ic, t, d]) => (
              <li key={t}><span className="lg-ic"><Icon n={ic} size={18} /></span><span><b>{t}</b><small>{d}</small></span></li>
            ))}
          </ul>
        </div>
        <div className="lg-brand-foot">
          <span className="tribar" aria-hidden="true"><i /><i /><i /></span>
          <span>Community Management System</span>
        </div>
      </aside>
      <main className="lg-main">
        {children}
        <p className="lg-foot">© {new Date().getFullYear()} UMC · Umurenge wa Gisozi</p>
      </main>
    </div>
  )
}

function Field({ id, label, ...p }) {
  return <><label htmlFor={id}>{label}</label><input id={id} {...p} /></>
}

function PasswordField({ id, label, value, onChange, autoComplete, placeholder = '••••••••' }) {
  const [show, setShow] = useState(false)
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <div className="lg-pw">
        <input id={id} type={show ? 'text' : 'password'} value={value} onChange={onChange} autoComplete={autoComplete} placeholder={placeholder} />
        <button type="button" onClick={() => setShow(s => !s)} aria-pressed={show}>{show ? 'Hisha' : 'Erekana'}</button>
      </div>
    </>
  )
}

export function Login() {
  const { user, loading, login } = useApp(); const nav = useNavigate()
  const [phone, setPhone] = useState(''), [pw, setPw] = useState(''), [err, setErr] = useState(''), [lang, setLang] = useState('RW'), [busy, setBusy] = useState(false), [help, setHelp] = useState(false)
  const showDemo = new URLSearchParams(window.location.search).has('demo')
  if (loading) return null
  if (user) return <Navigate to="/" replace />
  const go = async e => {
    e.preventDefault()
    if (!phone.trim() || !pw) return setErr('Andika telefoni n’ijambo ry’ibanga.')
    setBusy(true); const r = await login(phone, pw); setBusy(false); setErr(r || ''); if (!r) nav('/')
  }
  return (
    <AuthShell>
      <form className="lg-card" onSubmit={go} noValidate>
        <div className="lg-mobile-logo"><LogoMark size={44} /><b>UMC</b></div>
        <h1>Murakaza neza</h1>
        <p className="lg-sub">Injira kugira ngo ukomeze akazi kawe.</p>
        {err && <div className="lg-alert" role="alert">{err}</div>}
        <Field id="lg-phone" label="Telefoni" value={phone} onChange={e => setPhone(e.target.value)} placeholder="0788 …" inputMode="tel" autoComplete="username" autoFocus />
        <PasswordField id="lg-pw" label="Ijambo ry’ibanga" value={pw} onChange={e => setPw(e.target.value)} autoComplete="current-password" />
        <button className="lg-submit" disabled={busy}>{busy ? 'Biraje…' : 'Injira'}</button>
        <div className="lg-row">
          <button type="button" className="lg-link" aria-expanded={help} onClick={() => setHelp(h => !h)}>Wibagiwe ijambo ry’ibanga?</button>
          <select className="lg-lang" value={lang} onChange={e => setLang(e.target.value)} aria-label="Ururimi"><option>RW</option><option>EN</option><option>FR</option></select>
        </div>
        {help && <p className="lg-help">Vugana n’Akagari cyangwa Umurenge kugirango bagusubizeho ijambo ry’ibanga.</p>}
        {showDemo && (
          <div className="lg-demo">
            <b>Demo</b> · ijambo ry’ibanga: {DEMO_PASSWORD}
            <div>{DEMO.map(([l, p]) => <button type="button" key={p} onClick={() => { setPhone(p); setPw(DEMO_PASSWORD) }}>{l}</button>)}</div>
            <Link to="/umc">Reba incamake y’umushinga</Link>
          </div>
        )}
      </form>
    </AuthShell>
  )
}

export function ChangePassword() {
  const { user, loading, changePassword, logout } = useApp(); const nav = useNavigate()
  const [cur, setCur] = useState(''), [nw, setNw] = useState(''), [rep, setRep] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  if (loading) return null
  if (!user) return <Navigate to="/injira" replace />
  const go = async e => {
    e.preventDefault(); if (nw !== rep) return setErr('Amagambo y’ibanga mashya ntabwo ahuye.')
    setBusy(true); const r = await changePassword(cur, nw); setBusy(false); setErr(r || ''); if (!r) nav('/')
  }
  return (
    <AuthShell>
      <form className="lg-card" onSubmit={go} noValidate>
        <div className="lg-mobile-logo"><LogoMark size={44} /><b>UMC</b></div>
        <h1>Hindura ijambo ry’ibanga</h1>
        <p className="lg-sub">{user.mustChangePassword ? 'Ugomba guhitamo ijambo ry’ibanga rishya mbere yo gukomeza.' : 'Hitamo ijambo ry’ibanga rishya.'}</p>
        {err && <div className="lg-alert" role="alert">{err}</div>}
        <PasswordField id="cp-cur" label="Ijambo ry’ibanga rya none" value={cur} onChange={e => setCur(e.target.value)} autoComplete="current-password" />
        <PasswordField id="cp-new" label="Ijambo ry’ibanga rishya (nibura inyuguti 8)" value={nw} onChange={e => setNw(e.target.value)} autoComplete="new-password" />
        <PasswordField id="cp-rep" label="Subiramo ijambo ry’ibanga rishya" value={rep} onChange={e => setRep(e.target.value)} autoComplete="new-password" />
        <button className="lg-submit" disabled={busy}>{busy ? 'Biraje…' : 'Bika'}</button>
        <button type="button" className="lg-link" onClick={logout}>Sohoka</button>
      </form>
    </AuthShell>
  )
}

const HIER = [
  ['1 · Super Admin', 'Sisitemu yose', 'Acunga abakoresha, inzego, uburenganzira, igenamiterere, audit na backup.'],
  ['2 · Umurenge', 'Sector Officer · Gisozi', 'Abona Utugari 2, Imidugudu 14 n’Amasibo 42. Yemeza kandi agatanga ibyangombwa. Akemura ibibazo byoherejwe.'],
  ['3 · Akagari', 'Cell Officer · Ruhango, Musezero', 'Abona imidugudu yaryo gusa. Agenzura abinjiye n’ubusabe bw’ibyangombwa.'],
  ['4 · Umudugudu', 'Village Leader · Imidugudu 14', 'Areba ibyo amasibo yanditse. Yandika abaturage, kwimuka n’abinjiye. Atanga ubusabe n’ibibazo.'],
  ['5 · Isibo', 'Isibo Leader · Amasibo 42', 'Yandika abaturage b’isibo ryayo. Atanga ubusabe n’ibibazo, bikagera ku Mudugudu.'],
]
export function Cover() {
  return (<div className="page" style={{ padding: '2rem 1rem' }}>
    <div className="brand"><LogoMark size={44} /><div><h2>UMC Community Management System</h2><p className="muted" style={{ fontWeight: 400 }}>Gisozi Sector · Frontend v0.2 · ecrans 22</p></div></div>
    <h3 style={{ margin: '1.4rem 0 .7rem' }}>Inzego z’ubuyobozi · buri rwego rufite nibura umukoresha umwe</h3>
    <div className="hier">{HIER.map(h => <Card key={h[0]}><span className="pill">{h[0]}</span><h3 style={{ margin: '.6rem 0 .3rem' }}>{h[1]}</h3><p className="muted">{h[2]}</p></Card>)}</div>
    <p style={{ margin: '1rem 0' }}><b>Uburyo bukora:</b> Isibo ryandika → Umudugudu urareba → Akagari kigenzura → Umurenge cyemeza. Amakuru azamuka, ubuyobozi buramanuka.</p>
    <div className="row"><Link className="btn primary" to="/injira">Injira</Link><Link className="btn" to="/use-cases">Reba uburenganzira bwa buri rwego</Link></div></div>)
}
export function UseCases() {
  const { db } = useApp(); const sym = ['–', '◐', '●']
  return (<div className="page" style={{ padding: '2rem 1rem' }}><div className="crumb">Role matrix · presentation view</div><h2>Use cases & permissions</h2><p className="muted" style={{ marginBottom: '1rem' }}>Ni nde ukora iki, kuri buri rwego.</p>
    <Card><div className="scroll"><table className="mx"><thead><tr><th>Use case</th>{['Super Admin', 'Umurenge', 'Akagari', 'Umudugudu', 'Isibo'].map(h => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{USE.map(([k, l]) => <tr key={k}><td>{l}</td>{db.perm[k].map((v, i) => <td key={i}>{sym[v]}</td>)}</tr>)}</tbody></table></div>
      <p className="muted" style={{ marginTop: '.8rem' }}>● yuzuye mu rwego rwe · ◐ kureba cyangwa bigarukira · – nta burenganzira</p></Card>
    <div className="note"><b>Itegeko:</b> Umukoresha abona amakuru y’urwego rwe gusa: Isibo ⊂ Umudugudu ⊂ Akagari ⊂ Umurenge. Super Admin ni we wenyine ubona byose.</div>
    <p style={{ marginTop: '1rem' }}><Link to="/umc">‹ Subira ku ncamake</Link></p></div>)
}