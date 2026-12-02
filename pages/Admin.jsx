import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useApp, uid, USE, ROLES, ROLE_LABEL, DEMO_PASSWORD, TODAY } from '../lib/store.jsx'
import { Page, Card, Field, Pill, Table, downloadCSV } from '../components/ui.jsx'

export function Backup() {
  const { db, set, full, user, log, say } = useApp(), ok = full('backup')
  const [sch, setSch] = useState({ freq: 'Buri munsi', time: '02:00', where: 'Server' })
  const now = () => TODAY + ' ' + new Date().toTimeString().slice(0, 5)
  const run = () => { set('backups', l => [{ id: uid('b'), at: now(), size: '14.3 MB', by: user.name, status: 'OK' }, ...l]); log('BACKUP', 'Yakoze backup'); say('Backup yakozwe.') }
  const restore = e => { const file = e.target.files[0]; e.target.value = ''; if (!file) return
    if (!window.confirm('Gusubizamo bisimbuza amakuru yose. Komeza?')) return; if (!window.confirm('Emeza ubwa kabiri: amakuru ariho ubu azasibama.')) return
    log('RESTORE', 'Yasubije backup ' + file.name); say('Backup yasubijwemo (demo).') }
  const get = b => downloadCSV('backup-' + b.at.replace(/[: ]/g, '-') + '.csv', ['Igihe', 'Ingano', 'Byakozwe na'], [[b.at, b.size, b.by]])
  return (<Page crumb="Sisitemu" title="Backup & Restore" sub="Kubika no kugarura amakuru" actions={ok && <button className="primary" onClick={run}>Kora backup nonaha</button>}>
    {!ok && <div className="note" style={{ marginBottom: '1rem' }}>Ushobora kureba gusa. Gukora no gusubizamo backup ni Super Admin.</div>}
    <div className="grid g2"><Card title="Backup zikora"><div className="grid"><Field label="Inshuro"><select disabled={!ok} value={sch.freq} onChange={e => setSch({ ...sch, freq: e.target.value })}><option>Buri munsi</option><option>Buri cyumweru</option></select></Field>
      <Field label="Isaha"><input type="time" disabled={!ok} value={sch.time} onChange={e => setSch({ ...sch, time: e.target.value })} /></Field><Field label="Aho zibikwa"><select disabled={!ok} value={sch.where} onChange={e => setSch({ ...sch, where: e.target.value })}><option>Server</option><option>S3 (hanze ya server)</option></select></Field>
      {ok && <button className="primary" onClick={() => say('Gahunda yabitswe.')}>Bika gahunda</button>}</div></Card>
      <Card title="Subizamo backup"><Field label="Hitamo dosiye .json"><input type="file" accept=".json" disabled={!ok} onChange={restore} /></Field><div className="note" style={{ marginTop: '.8rem' }}>Gusubizamo bisimbuza amakuru yose. Bisaba kwemeza kabiri.</div></Card></div>
    <Card><Table size={5} rows={db.backups} cols={[['Igihe', b => b.at], ['Ingano', b => b.size], ['Byakozwe na', b => b.by], ['Imiterere', b => <Pill s={b.status} />], ['Ibikorwa', b => <button className="mini" onClick={() => get(b)}>Kuramo</button>]]} /></Card></Page>)
}

export function Users() {
  const { db, set, full, unit, log, say } = useApp(), ok = full('users')
  const [q, setQ] = useState(''), [role, setRole] = useState(''), [st, setSt] = useState('')
  const rows = db.users.filter(u => (u.name + u.phone).toLowerCase().includes(q.toLowerCase()) && (!role || u.role === role) && (!st || u.status === st))
  const toggle = u => { const s = u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'; set('users', l => l.map(x => x.id === u.id ? { ...x, status: s } : x)); log(s === 'SUSPENDED' ? 'SUSPEND' : 'ACTIVATE', u.name); say(s === 'SUSPENDED' ? 'Konti yahagaritswe.' : 'Konti yongeye gukora.') }
  const reset = u => { set('users', l => l.map(x => x.id === u.id ? { ...x, password: DEMO_PASSWORD } : x)); log('RESET_PASSWORD', u.name); say('Ijambo ry’ibanga ry’agateganyo: ' + DEMO_PASSWORD) }
  return (<Page crumb="Sisitemu yose" title="Abakoresha" sub="Abakozi bose bafite konti" actions={ok && <Link className="btn primary" to="/abakoresha/new">+ Umukoresha mushya</Link>}>
    <div className="toolbar t4"><input value={q} onChange={e => setQ(e.target.value)} placeholder="Shakisha izina cyangwa telefoni" /><select value={role} onChange={e => setRole(e.target.value)}><option value="">Uruhare</option>{ROLES.map(r => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select>
      <select value={st} onChange={e => setSt(e.target.value)}><option value="">Imiterere</option><option value="ACTIVE">Akora</option><option value="SUSPENDED">Yahagaritswe</option></select><button onClick={() => { setQ(''); setRole(''); setSt('') }}>Siba</button></div>
    <Card><Table rows={rows} cols={[['Amazina', u => <b>{u.name}</b>], ['Uruhare', u => ROLE_LABEL[u.role]], ['Urwego', u => unit(u.unitId).name], ['Telefoni', u => u.phone], ['Imiterere', u => <Pill s={u.status} />],
      ['Ibikorwa', u => ok && u.role !== 'SUPER_ADMIN' ? <span className="row"><button className="mini" onClick={() => toggle(u)}>{u.status === 'ACTIVE' ? 'Hagarika' : 'Ongera ukore'}</button><button className="mini" onClick={() => reset(u)}>Ijambo ry’ibanga</button></span> : '—']]} /></Card></Page>)
}

export function UserForm() {
  const { db, set, full, unit, log, say } = useApp(), nav = useNavigate()
  const [f, setF] = useState({ name: '', phone: '', email: '', role: 'VILLAGE', cell: '', village: '', pw: 'Umc#' + Math.floor(1000 + Math.random() * 9000) }), [err, setErr] = useState('')
  if (!full('users')) return <Page title="Umukoresha mushya"><div className="note">Ntufite uburenganzira bwo gukora konti.</div></Page>
  const s = k => ({ value: f[k], onChange: e => setF({ ...f, [k]: e.target.value }) })
  const cells = db.units.filter(u => u.type === 'CELL'), vills = db.units.filter(u => u.type === 'VILLAGE' && u.parentId === f.cell)
  const cov = t => { const us = db.units.filter(u => u.type === t); return [us.filter(u => db.users.some(x => x.unitId === u.id && x.status === 'ACTIVE')).length, us.length] }
  const save = e => {
    e.preventDefault(); const unitId = f.role === 'VILLAGE' ? f.village : f.role === 'CELL' ? f.cell : 'gisozi'
    if (!f.name.trim() || !f.phone.trim() || !unitId) return setErr('Amazina, telefoni n’urwego biba ngombwa.')
    if (!/^07\d{8}$/.test(f.phone)) return setErr('Telefoni igomba kuba imibare 10 itangira na 07.')
    if (db.users.some(u => u.phone === f.phone)) return setErr('Iyi telefoni isanzwe ikoreshwa.')
    set('users', l => [...l, { id: uid('u'), name: f.name.trim(), phone: f.phone, email: f.email, role: f.role, unitId, status: 'ACTIVE', password: f.pw }]); log('CREATE', 'Yakoze konti ya ' + f.name); say('Konti yabitswe. Ijambo ry’ibanga: ' + f.pw); nav('/abakoresha')
  }
  return (<Page crumb="Sisitemu yose" title="Umukoresha mushya" sub="Konti n’urwego akoreramo"><div className="grid side"><form className="card form" onSubmit={save}>
    <Field label="Amazina *"><input {...s('name')} /></Field><Field label="Telefoni *"><input {...s('phone')} inputMode="tel" placeholder="07…" /></Field><Field label="Imeri"><input type="email" {...s('email')} /></Field>
    <Field label="Uruhare *"><select value={f.role} onChange={e => setF({ ...f, role: e.target.value, cell: '', village: '' })}>{ROLES.map(r => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></Field>
    <Field label="Umurenge"><input value="Gisozi" disabled /></Field>
    {['CELL', 'VILLAGE'].includes(f.role) && <Field label="Akagari *"><select value={f.cell} onChange={e => setF({ ...f, cell: e.target.value, village: '' })}><option value="">Hitamo…</option>{cells.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>}
    {f.role === 'VILLAGE' && <Field label="Umudugudu *"><select {...s('village')} disabled={!f.cell}><option value="">Hitamo…</option>{vills.map(v => <option key={v.id} value={v.id}>{v.name}{db.users.some(x => x.unitId === v.id) ? '' : ' ⚠ nta mukoresha'}</option>)}</select></Field>}
    <Field label="Ijambo ry’agateganyo"><input {...s('pw')} /></Field>{err && <p className="err full" role="alert">{err}</p>}
    <div className="row full"><button className="primary">Bika</button><button type="button" onClick={() => nav(-1)}>Hagarika</button></div></form>
    <Card title="Ibikenewe ku nzego (nibura 1)">{[['Umurenge', 'SECTOR'], ['Utugari', 'CELL'], ['Imidugudu', 'VILLAGE']].map(([l, t]) => { const [a, b] = cov(t); return <div className="cov" key={t}><span>{l}</span><b className={a < b ? 'warn' : ''}>{a}/{b} {a < b ? '⚠' : '✓'}</b></div> })}</Card></div></Page>)
}

export function Units() {
  const { db, set, unit, log, say } = useApp(), [f, setF] = useState({ type: 'VILLAGE', name: '', parent: 'ruhango' })
  const n = id => db.users.filter(u => u.unitId === id && u.status === 'ACTIVE').length
  const rename = u => { const v = window.prompt('Izina rishya:', u.name); if (!v || !v.trim()) return; set('units', l => l.map(x => x.id === u.id ? { ...x, name: v.trim() } : x)); log('UPDATE', 'Yahinduye urwego ' + u.name); say('Byahinduwe.') }
  const add = e => { e.preventDefault(); const name = f.name.trim(); if (!name) return say('Andika izina ry’urwego.', 'bad')
    const id = name.toLowerCase().replace(/\s+/g, '-'); if (db.units.some(u => u.id === id)) return say('Uru rwego rusanzweho.', 'bad')
    set('units', l => [...l, { id, type: f.type, name, parentId: f.type === 'CELL' ? 'gisozi' : f.parent }]); log('CREATE', 'Yongeyeho urwego ' + name); say('Urwego rwongeweho. Ongeraho umukoresha warwo.'); setF({ ...f, name: '' }) }
  return (<Page crumb="Umurenge › Utugari › Imidugudu" title="Inzego (Units)" sub="Gucunga imiterere y’ubuyobozi">
    <form className="card toolbar" onSubmit={add} style={{ gridTemplateColumns: '1fr 1.5fr 1fr auto' }}><select value={f.type} onChange={e => setF({ ...f, type: e.target.value })} aria-label="Ubwoko"><option value="VILLAGE">Umudugudu</option><option value="CELL">Akagari</option></select>
      <input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="Izina ry’urwego rushya" aria-label="Izina" /><select value={f.parent} disabled={f.type === 'CELL'} onChange={e => setF({ ...f, parent: e.target.value })}>{db.units.filter(u => u.type === 'CELL').map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select><button className="primary">+ Ongeraho urwego</button></form>
    <div className="grid g2">{db.units.filter(u => u.type === 'CELL').map(c => { const vs = db.units.filter(v => v.parentId === c.id); return (<Card key={c.id} title={`Akagari ka ${c.name} (${vs.length})`} right={<button className="mini" onClick={() => rename(c)}>Hindura</button>}><div className="list">{vs.map(v => <div key={v.id}><span>{v.name}</span><span className="row"><span className={'pill ' + (n(v.id) ? 'ok' : 'wait')}>{n(v.id)} {n(v.id) ? '●' : '⚠'} ukoresha</span><button className="mini" onClick={() => rename(v)}>Hindura</button></span></div>)}</div></Card>) })}</div></Page>)
}

export function Roles() {
  const { db, set, log, say } = useApp(), [d, setD] = useState(() => JSON.parse(JSON.stringify(db.perm))), dirty = JSON.stringify(d) !== JSON.stringify(db.perm)
  const cyc = (k, i) => { if (i === 0) return; const c = [...d[k]]; c[i] = (c[i] + 1) % 3; setD({ ...d, [k]: c }) }
  const sym = ['☐ nta', '◐ bigarukira', '☑ yuzuye']
  return (<Page crumb="Sisitemu yose" title="Uburenganzira n’inshingano" sub="Kanda kuri buri kasanduku uhindure icyo uruhare rushobora gukora" actions={<button className="primary" disabled={!dirty} onClick={() => { set('perm', d); log('UPDATE', 'Yahinduye uburenganzira'); say('Uburenganzira bwabitswe. Bukora ku bakoresha bose b’uruhare.') }}>Bika</button>}>
    <Card><div className="scroll"><table className="mx"><thead><tr><th>Use case</th>{ROLES.map(r => <th key={r}>{ROLE_LABEL[r]}</th>)}</tr></thead>
      <tbody>{USE.map(([k, l]) => <tr key={k}><td>{l}</td>{d[k].map((v, i) => <td key={i}><button className={'mini' + (v === 2 ? ' on' : '')} disabled={i === 0} onClick={() => cyc(k, i)} aria-label={`${l} · ${ROLE_LABEL[ROLES[i]]}: ${sym[v]}`} style={{ minWidth: 100 }}>{sym[v]}</button></td>)}</tr>)}</tbody></table></div></Card>
    <div className="note">Super Admin akomeza kugira ububasha bwose. Impinduka zikora ku bakoresha bose b’uruhare, kandi zandikwa mu audit log.</div></Page>)
}

export function Settings() {
  const { db, set, log, say } = useApp(), [s, setS] = useState(() => JSON.parse(JSON.stringify(db.settings))), [nd, setNd] = useState(''), [nr, setNr] = useState('')
  const tog = (k, i) => setS({ ...s, [k]: s[k].map((x, j) => j === i ? [x[0], !x[1]] : x) })
  const list = (k, t, nv, setNv) => (<Card title={t}><div className="list">{s[k].map((x, i) => <div key={x[0]}><span>{x[0]}</span><button className="mini" onClick={() => tog(k, i)}>{x[1] ? 'Gikora' : 'Ntigikora'}</button></div>)}</div>
    <div className="row" style={{ marginTop: '.6rem' }}><input value={nv} onChange={e => setNv(e.target.value)} placeholder="Ongeraho…" style={{ flex: 1 }} /><button onClick={() => { if (nv.trim()) { setS({ ...s, [k]: [...s[k], [nv.trim(), true]] }); setNv('') } }}>+</button></div></Card>)
  return (<Page crumb="Sisitemu yose" title="Igenamiterere" sub="Amahitamo rusange ya sisitemu" actions={<button className="primary" onClick={() => { set('settings', s); log('UPDATE', 'Yahinduye igenamiterere'); say('Igenamiterere ryabitswe.') }}>Bika</button>}>
    <div className="grid g2">{list('docTypes', 'Ubwoko bw’ibyangombwa', nd, setNd)}{list('reasons', 'Impamvu zo kwimuka', nr, setNr)}
      <Card title="Ururimi n’umutekano"><div className="grid"><Field label="Ururimi rwa mbere"><select value={s.lang} onChange={e => setS({ ...s, lang: e.target.value })}><option>Kinyarwanda</option><option>English</option><option>Français</option></select></Field>
        <Field label="Igihe session irangira (iminota)"><input type="number" min="5" max="240" value={s.session} onChange={e => setS({ ...s, session: +e.target.value })} /></Field></div></Card>
      <Card title="Imenyesha"><div className="grid"><Field label="SMS ku busabe bushya"><select value={s.sms} onChange={e => setS({ ...s, sms: e.target.value })}><option>Yego</option><option>Oya</option></select></Field>
        <Field label="Imeri y’ibyoherejwe"><select value={s.email} onChange={e => setS({ ...s, email: e.target.value })}><option>Yego</option><option>Oya</option></select></Field></div></Card></div></Page>)
}

export function Audit() {
  const { db, scope, user, log, say } = useApp(), [q, setQ] = useState(''), [who, setWho] = useState(''), [act, setAct] = useState(''), [day, setDay] = useState('')
  const all = scope(db.audit), rows = all.filter(a => (a.text + a.user).toLowerCase().includes(q.toLowerCase()) && (!who || a.user === who) && (!act || a.action === act) && (!day || a.at.startsWith(day)))
  return (<Page crumb="Sisitemu yose" title="Audit log" sub="Ibikorwa byose byakozwe n’abakoresha" actions={<button onClick={() => downloadCSV('audit.csv', ['Igihe', 'Umukoresha', 'Uruhare', 'Igikorwa', 'Urwego', 'Ibisobanuro'], rows.map(a => [a.at, a.user, a.role, a.action, a.unit, a.text]))}>Kuramo CSV</button>}>
    <div className="toolbar"><input value={q} onChange={e => setQ(e.target.value)} placeholder="Shakisha ibisobanuro" /><select value={who} onChange={e => setWho(e.target.value)}><option value="">Umukoresha</option>{[...new Set(all.map(a => a.user))].map(u => <option key={u}>{u}</option>)}</select>
      <select value={act} onChange={e => setAct(e.target.value)}><option value="">Igikorwa</option>{[...new Set(all.map(a => a.action))].map(a => <option key={a}>{a}</option>)}</select><input type="date" value={day} onChange={e => setDay(e.target.value)} aria-label="Itariki" /><button onClick={() => { setQ(''); setWho(''); setAct(''); setDay('') }}>Siba</button></div>
    {user.role === 'SECTOR' && <div className="note" style={{ marginBottom: '1rem' }}>Umurenge ubona ibikorwa by’agace kawo gusa.</div>}
    <Card><Table size={10} rows={rows} cols={[['Igihe', a => a.at], ['Umukoresha', a => a.user], ['Uruhare', a => ROLE_LABEL[a.role]], ['Igikorwa', a => <Pill s="SUBMITTED">{a.action}</Pill>], ['Urwego', a => a.unit], ['Ibisobanuro', a => a.text]]} /></Card></Page>)
}
