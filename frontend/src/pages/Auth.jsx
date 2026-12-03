import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useApp, USE, DEMO_PASSWORD } from '../lib/store.jsx'
import { Card } from '../components/ui.jsx'

const DEMO = [['Super Admin', '0788000001'], ['Umurenge', '0788000002'], ['Akagari', '0788000003'], ['Umudugudu', '0788000004'], ['Isibo', '0788210000']]

export function Login() {
  const { user, loading, login } = useApp(); const nav = useNavigate()
  const [phone, setPhone] = useState(''), [pw, setPw] = useState(''), [err, setErr] = useState(''), [lang, setLang] = useState('RW'), [busy, setBusy] = useState(false)
  const showDemo = new URLSearchParams(window.location.search).has('demo')
  if (loading) return null
  if (user) return <Navigate to="/" replace />
  const go = async e => { e.preventDefault(); setBusy(true); const r = await login(phone, pw); setBusy(false); setErr(r || ''); if (!r) nav('/') }
  return (<div className="center"><form className="card login" onSubmit={go}>
    <div className="brand"><div className="logo">UMC</div>UMC Community Management</div>
    <div><h2>Injira</h2><p className="muted">Gisozi Sector</p></div>
    <label className="field"><span>Telefoni</span><input value={phone} onChange={e => setPhone(e.target.value)} placeholder="0788 …" inputMode="tel" autoComplete="username" autoFocus /></label>
    <label className="field"><span>Ijambo ry’ibanga</span><input type="password" value={pw} onChange={e => setPw(e.target.value)} placeholder="••••••••" autoComplete="current-password" /></label>
    {err && <p className="err" role="alert">{err}</p>}
    <button className="primary" disabled={busy}>{busy ? 'Biraje…' : 'Injira'}</button>
    <div className="row" style={{ justifyContent: 'space-between' }}><a href="#reset" onClick={e => { e.preventDefault(); setErr('Vugana n’Akagari cyangwa Umurenge kugirango bagusubizeho ijambo ry’ibanga.') }}>Wibagiwe ijambo ry’ibanga?</a>
      <select style={{ width: 'auto', minHeight: 34 }} value={lang} onChange={e => setLang(e.target.value)} aria-label="Ururimi"><option>RW</option><option>EN</option><option>FR</option></select></div>
    {showDemo && (<>
      <div className="note"><b>Demo</b> · ijambo ry’ibanga: {DEMO_PASSWORD}<div className="row" style={{ marginTop: 6 }}>
        {DEMO.map(([l, p]) => <button type="button" key={p} className="mini" onClick={() => { setPhone(p); setPw(DEMO_PASSWORD) }}>{l}</button>)}</div></div>
      <Link to="/umc">Reba incamake y’umushinga</Link>
    </>)}
  </form></div>)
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
  return (<div className="center"><form className="card login" onSubmit={go}>
    <div><h2>Hindura ijambo ry’ibanga</h2>{user.mustChangePassword && <p className="muted">Ugomba guhitamo ijambo ry’ibanga rishya mbere yo gukomeza.</p>}</div>
    <label className="field"><span>Ijambo ry’ibanga rya none</span><input type="password" value={cur} onChange={e => setCur(e.target.value)} autoComplete="current-password" /></label>
    <label className="field"><span>Ijambo ry’ibanga rishya (nibura inyuguti 8)</span><input type="password" value={nw} onChange={e => setNw(e.target.value)} autoComplete="new-password" /></label>
    <label className="field"><span>Subiramo ijambo ry’ibanga rishya</span><input type="password" value={rep} onChange={e => setRep(e.target.value)} autoComplete="new-password" /></label>
    {err && <p className="err" role="alert">{err}</p>}
    <button className="primary" disabled={busy}>{busy ? 'Biraje…' : 'Bika'}</button>
    <button type="button" className="mini" onClick={logout}>Sohoka</button>
  </form></div>)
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
    <div className="brand"><div className="logo">UMC</div><div><h2>UMC Community Management System</h2><p className="muted" style={{ fontWeight: 400 }}>Gisozi Sector · Frontend v0.2 · ecrans 22</p></div></div>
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