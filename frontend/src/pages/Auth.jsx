import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useApp, USE, ROLE_LABEL, DEMO_PASSWORD } from '../lib/store.jsx'
import { Card } from '../components/ui.jsx'

export function Login() {
  const { user, login, db } = useApp(); const nav = useNavigate()
  const [phone, setPhone] = useState(''), [pw, setPw] = useState(''), [err, setErr] = useState(''), [lang, setLang] = useState('RW')
  if (user) return <Navigate to="/" replace />
  const go = e => { e.preventDefault(); const r = login(phone, pw); setErr(r || ''); if (!r) nav('/') }
  return (<div className="center"><form className="card login" onSubmit={go}>
    <div className="brand"><div className="logo">UMC</div>UMC Community Management</div>
    <div><h2>Injira</h2><p className="muted">Gisozi Sector</p></div>
    <label className="field"><span>Telefoni cyangwa imeri</span><input value={phone} onChange={e => setPhone(e.target.value)} placeholder="0788 …" inputMode="tel" autoFocus /></label>
    <label className="field"><span>Ijambo ry’ibanga</span><input type="password" value={pw} onChange={e => setPw(e.target.value)} placeholder="••••••••" /></label>
    {err && <p className="err" role="alert">{err}</p>}
    <button className="primary">Injira</button>
    <div className="row" style={{ justifyContent: 'space-between' }}><a href="#reset" onClick={e => { e.preventDefault(); setErr('Vugana n’Akagari cyangwa Umurenge kugirango bagusubizeho ijambo ry’ibanga.') }}>Wibagiwe ijambo ry’ibanga?</a>
      <select style={{ width: 'auto', minHeight: 34 }} value={lang} onChange={e => setLang(e.target.value)} aria-label="Ururimi"><option>RW</option><option>EN</option><option>FR</option></select></div>
    <div className="note"><b>Demo</b> · ijambo ry’ibanga: {DEMO_PASSWORD}<div className="row" style={{ marginTop: 6 }}>
      {db.users.slice(0, 4).map(u => <button type="button" key={u.id} className="mini" onClick={() => { setPhone(u.phone); setPw(DEMO_PASSWORD) }}>{ROLE_LABEL[u.role]}</button>)}</div></div>
    <Link to="/umc">Reba incamake y’umushinga</Link>
  </form></div>)
}

const HIER = [['1 · Super Admin', 'Sisitemu yose', 'Acunga abakoresha, inzego, uburenganzira, igenamiterere, audit na backup.'], ['2 · Umurenge', 'Sector Officer · Gisozi', 'Abona Utugari 2 n’Imidugudu 14. Yemeza kandi agatanga ibyangombwa. Akemura ibibazo byoherejwe.'], ['3 · Akagari', 'Cell Officer · Ruhango, Musezero', 'Abona imidugudu yaryo gusa. Agenzura abinjiye n’ubusabe bw’ibyangombwa.'], ['4 · Umudugudu', 'Village Leader · Imidugudu 14', 'Yandika abaturage, kwimuka n’abinjiye. Atanga ubusabe n’ibibazo.']]
export function Cover() {
  return (<div className="page" style={{ padding: '2rem 1rem' }}>
    <div className="brand"><div className="logo">UMC</div><div><h2>UMC Community Management System</h2><p className="muted" style={{ fontWeight: 400 }}>Gisozi Sector · Frontend v0.2 · ecrans 22</p></div></div>
    <h3 style={{ margin: '1.4rem 0 .7rem' }}>Inzego z’ubuyobozi · buri rwego rufite nibura umukoresha umwe</h3>
    <div className="hier">{HIER.map(h => <Card key={h[0]}><span className="pill">{h[0]}</span><h3 style={{ margin: '.6rem 0 .3rem' }}>{h[1]}</h3><p className="muted">{h[2]}</p></Card>)}</div>
    <p style={{ margin: '1rem 0' }}><b>Uburyo bukora:</b> Umudugudu yandika → Akagari kigenzura → Umurenge cyemeza. Amakuru azamuka, ubuyobozi buramanuka.</p>
    <div className="row"><Link className="btn primary" to="/injira">Injira</Link><Link className="btn" to="/use-cases">Reba uburenganzira bwa buri rwego</Link></div></div>)
}
export function UseCases() {
  const { db } = useApp(); const sym = ['–', '◐', '●']
  return (<div className="page" style={{ padding: '2rem 1rem' }}><div className="crumb">Role matrix · presentation view</div><h2>Use cases & permissions</h2><p className="muted" style={{ marginBottom: '1rem' }}>Ni nde ukora iki, kuri buri rwego.</p>
    <Card><div className="scroll"><table className="mx"><thead><tr><th>Use case</th>{['Super Admin', 'Umurenge', 'Akagari', 'Umudugudu'].map(h => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{USE.map(([k, l]) => <tr key={k}><td>{l}</td>{db.perm[k].map((v, i) => <td key={i}>{sym[v]}</td>)}</tr>)}</tbody></table></div>
      <p className="muted" style={{ marginTop: '.8rem' }}>● yuzuye mu rwego rwe · ◐ kureba cyangwa bigarukira · – nta burenganzira</p></Card>
    <div className="note"><b>Itegeko:</b> Umukoresha abona amakuru y’urwego rwe gusa: Umudugudu ⊂ Akagari ⊂ Umurenge. Super Admin ni we wenyine ubona byose.</div>
    <p style={{ marginTop: '1rem' }}><Link to="/umc">‹ Subira ku ncamake</Link></p></div>)
}
