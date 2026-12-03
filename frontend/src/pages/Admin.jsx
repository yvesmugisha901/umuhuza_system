// FRONTEND -> frontend/src/pages/Admin.jsx  (complete file, replaces the old one)
import { Fragment, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useApp, uid, ROLES, ROLE_LABEL, TODAY } from '../lib/store.jsx'
import { post, patch, put, qs, useFetch } from '../lib/api.js'
import { Page, Card, Field, Pill, Table, downloadCSV } from '../components/ui.jsx'

// Backup: still demo data (no backend module yet)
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

// Users: connected to the API
export function Users() {
  const { db, user, has, unit, reload, say } = useApp()
  const [q, setQ] = useState(''), [role, setRole] = useState(''), [st, setSt] = useState('')
  const rows = db.users.filter(u => (u.name + u.phone).toLowerCase().includes(q.toLowerCase()) && (!role || u.role === role) && (!st || u.status === st))
  const toggle = async u => {
    try { await post(`/users/${u.id}/suspend`, { suspended: u.status === 'ACTIVE' }); await reload(); say(u.status === 'ACTIVE' ? 'Konti yahagaritswe.' : 'Konti yongeye gukora.') }
    catch (e) { say(e.message, 'bad') }
  }
  const reset = async u => {
    if (!window.confirm('Gusubizaho ijambo ry’ibanga rya ' + u.name + '?')) return
    try { const r = await post(`/users/${u.id}/reset-password`); window.alert('Ijambo ry’ibanga ry’agateganyo (rigaragara rimwe gusa):\n' + r.temporaryPassword) }
    catch (e) { say(e.message, 'bad') }
  }
  // Isibo names repeat in every village, so show "Village · Isibo".
  const place = u => u.role === 'SUPER_ADMIN' ? '—'
    : u.role === 'ISIBO' ? `${unit(unit(u.unitId)?.parentId)?.name || ''} · ${unit(u.unitId)?.name || '—'}`
    : unit(u.unitId)?.name || '—'
  return (<Page crumb="Sisitemu yose" title="Abakoresha" sub="Abakozi bose bafite konti" actions={has('user.create') && <Link className="btn primary" to="/abakoresha/new">+ Umukoresha mushya</Link>}>
    <div className="toolbar t4"><input value={q} onChange={e => setQ(e.target.value)} placeholder="Shakisha izina cyangwa telefoni" /><select value={role} onChange={e => setRole(e.target.value)}><option value="">Uruhare</option>{ROLES.map(r => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select>
      <select value={st} onChange={e => setSt(e.target.value)}><option value="">Imiterere</option><option value="ACTIVE">Akora</option><option value="SUSPENDED">Yahagaritswe</option></select><button onClick={() => { setQ(''); setRole(''); setSt('') }}>Siba</button></div>
    <Card><Table rows={rows} cols={[['Amazina', u => <b>{u.name}</b>], ['Uruhare', u => ROLE_LABEL[u.role]], ['Urwego', place], ['Telefoni', u => u.phone], ['Imiterere', u => <Pill s={u.status} />],
      ['Ibikorwa', u => u.id === user.id || u.role === 'SUPER_ADMIN' ? '—' : <span className="row">
        {has('user.suspend') && <button className="mini" onClick={() => toggle(u)}>{u.status === 'ACTIVE' ? 'Hagarika' : 'Ongera ukore'}</button>}
        {has('user.reset_password') && <button className="mini" onClick={() => reset(u)}>Ijambo ry’ibanga</button>}</span>]]} /></Card></Page>)
}

export function UserForm() {
  const { db, has, reload } = useApp(), nav = useNavigate()
  const [f, setF] = useState({ name: '', phone: '', email: '', role: 'VILLAGE', cell: '', village: '', isibo: '', pw: 'Umc#' + Math.floor(1000 + Math.random() * 9000) }), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  if (!has('user.create')) return <Page title="Umukoresha mushya"><div className="note">Ntufite uburenganzira bwo gukora konti.</div></Page>
  const s = k => ({ value: f[k], onChange: e => setF({ ...f, [k]: e.target.value }) })
  const cells = db.units.filter(u => u.type === 'CELL'), vills = db.units.filter(u => u.type === 'VILLAGE' && u.parentId === f.cell)
  const isibos = db.units.filter(u => u.type === 'ISIBO' && u.parentId === f.village)
  const cov = t => { const us = db.units.filter(u => u.type === t); return [us.filter(u => db.users.some(x => x.unitId === u.id && x.status === 'ACTIVE')).length, us.length] }
  const save = async e => {
    e.preventDefault()
    const slugId = f.role === 'ISIBO' ? f.isibo : f.role === 'VILLAGE' ? f.village : f.role === 'CELL' ? f.cell : f.role === 'SECTOR' ? 'gisozi' : null
    if (!f.name.trim() || !f.phone.trim() || (f.role !== 'SUPER_ADMIN' && !slugId)) return setErr('Amazina, telefoni n’urwego biba ngombwa.')
    if (!/^07\d{8}$/.test(f.phone)) return setErr('Telefoni igomba kuba imibare 10 itangira na 07.')
    if (db.users.some(u => u.phone === f.phone)) return setErr('Iyi telefoni isanzwe ikoreshwa.')
    const u = slugId && db.units.find(x => x.id === slugId)
    setBusy(true); setErr('')
    try {
      const r = await post('/users', { fullName: f.name.trim(), phone: f.phone, email: f.email.trim() || null, roleCode: f.role, unitId: u ? u.apiId : null, password: f.pw })
      await reload()
      window.alert('Konti yabitswe.\nIjambo ry’agateganyo (rigaragara rimwe gusa): ' + r.temporaryPassword + '\nUmukoresha azasabwa kurihindura igihe ya mbere yinjiye.')
      nav('/abakoresha')
    } catch (e2) { setErr(e2.details?.[0] ? `${e2.message}: ${e2.details[0].message}` : e2.message) } finally { setBusy(false) }
  }
  return (<Page crumb="Sisitemu yose" title="Umukoresha mushya" sub="Konti n’urwego akoreramo"><div className="grid side"><form className="card form" onSubmit={save}>
    <Field label="Amazina *"><input {...s('name')} /></Field><Field label="Telefoni *"><input {...s('phone')} inputMode="tel" placeholder="07…" /></Field><Field label="Imeri"><input type="email" {...s('email')} /></Field>
    <Field label="Uruhare *"><select value={f.role} onChange={e => setF({ ...f, role: e.target.value, cell: '', village: '', isibo: '' })}>{ROLES.map(r => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></Field>
    <Field label="Umurenge"><input value="Gisozi" disabled /></Field>
    {['CELL', 'VILLAGE', 'ISIBO'].includes(f.role) && <Field label="Akagari *"><select value={f.cell} onChange={e => setF({ ...f, cell: e.target.value, village: '', isibo: '' })}><option value="">Hitamo…</option>{cells.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>}
    {['VILLAGE', 'ISIBO'].includes(f.role) && <Field label="Umudugudu *"><select value={f.village} onChange={e => setF({ ...f, village: e.target.value, isibo: '' })} disabled={!f.cell}><option value="">Hitamo…</option>{vills.map(v => <option key={v.id} value={v.id}>{v.name}{f.role === 'VILLAGE' && !db.users.some(x => x.unitId === v.id) ? ' ⚠ nta mukoresha' : ''}</option>)}</select></Field>}
    {f.role === 'ISIBO' && <Field label="Isibo *"><select {...s('isibo')} disabled={!f.village}><option value="">Hitamo…</option>{isibos.map(x => <option key={x.id} value={x.id}>{x.name}{db.users.some(u => u.unitId === x.id) ? '' : ' ⚠ nta mukoresha'}</option>)}</select></Field>}
    <Field label="Ijambo ry’agateganyo"><input {...s('pw')} /></Field>{err && <p className="err full" role="alert">{err}</p>}
    <div className="row full"><button className="primary" disabled={busy}>{busy ? 'Biraje…' : 'Bika'}</button><button type="button" onClick={() => nav(-1)}>Hagarika</button></div></form>
    <Card title="Ibikenewe ku nzego (nibura 1)">{[['Umurenge', 'SECTOR'], ['Utugari', 'CELL'], ['Imidugudu', 'VILLAGE'], ['Ibisibo', 'ISIBO']].map(([l, t]) => { const [a, b] = cov(t); return <div className="cov" key={t}><span>{l}</span><b className={a < b ? 'warn' : ''}>{a}/{b} {a < b ? '⚠' : '✓'}</b></div> })}</Card></div></Page>)
}

// Units: connected to the API
export function Units() {
  const { db, full, reload, say } = useApp(), ok = full('units'), [f, setF] = useState({ type: 'VILLAGE', name: '', parent: 'ruhango' })
  const n = id => db.users.filter(u => u.unitId === id && u.status === 'ACTIVE').length
  const cells = db.units.filter(u => u.type === 'CELL')
  const run = async (fn, msg) => { try { await fn(); await reload(); say(msg); return true } catch (e) { say(e.message, 'bad'); return false } }
  // Renaming changes the slug id, so mock records of that unit lose their link until residents etc. move to the API.
  const rename = u => { const v = window.prompt('Izina rishya:', u.name); if (!v || !v.trim() || v.trim() === u.name) return; run(() => patch(`/units/${u.apiId}`, { name: v.trim() }), 'Byahinduwe.') }
  const add = async e => {
    e.preventDefault(); const name = f.name.trim(); if (!name) return say('Andika izina ry’urwego.', 'bad')
    const parent = f.type === 'CELL' ? db.units.find(u => u.type === 'SECTOR') : db.units.find(u => u.id === f.parent)
    if (await run(() => post('/units', { type: f.type, name, parentId: parent?.apiId }), 'Urwego rwongeweho. Ongeraho umukoresha warwo.')) setF({ ...f, name: '' })
  }
  const card = (title, vs, right) => (<Card key={title} title={title} right={right}><div className="list">{vs.map(v => <div key={v.id}><span>{v.name}</span><span className="row">
    <span className={'pill ' + (n(v.id) ? 'ok' : 'wait')}>{n(v.id)} {n(v.id) ? '●' : '⚠'} ukoresha</span>{ok && <button className="mini" onClick={() => rename(v)}>Hindura</button>}</span></div>)}</div></Card>)
  return (<Page crumb="Umurenge › Utugari › Imidugudu" title="Inzego (Units)" sub="Gucunga imiterere y’ubuyobozi">
    {ok && <form className="card toolbar" onSubmit={add} style={{ gridTemplateColumns: '1fr 1.5fr 1fr auto' }}><select value={f.type} onChange={e => setF({ ...f, type: e.target.value })} aria-label="Ubwoko"><option value="VILLAGE">Umudugudu</option><option value="CELL">Akagari</option></select>
      <input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="Izina ry’urwego rushya" aria-label="Izina" /><select value={f.parent} disabled={f.type === 'CELL'} onChange={e => setF({ ...f, parent: e.target.value })}>{cells.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select><button className="primary">+ Ongeraho urwego</button></form>}
    <div className="grid g2">{cells.length
      ? cells.map(c => { const vs = db.units.filter(v => v.parentId === c.id); return card(`Akagari ka ${c.name} (${vs.length})`, vs, ok && <button className="mini" onClick={() => rename(c)}>Hindura</button>) })
      : card('Umudugudu wawe', db.units.filter(u => u.type === 'VILLAGE'))}</div></Page>)
}

// Roles: connected to the API
export function Roles() {
  const { has, say } = useApp(), ok = has('role.manage')
  const roles = useFetch('/roles'), perms = useFetch('/roles/permissions')
  const [d, setD] = useState(null) // unsaved edits: { ROLE_CODE: [permission codes] }
  if (roles.error || perms.error) return <Page title="Uburenganzira n’inshingano"><p className="err">{(roles.error || perms.error).message}</p></Page>
  if (!roles.data || !perms.data) return <Page title="Uburenganzira n’inshingano"><p className="muted">Biraje…</p></Page>
  const saved = Object.fromEntries(roles.data.data.map(r => [r.code, r.permissions])), cur = d || saved
  const changed = roles.data.data.filter(r => d && JSON.stringify([...d[r.code]].sort()) !== JSON.stringify(r.permissions))
  const flip = (rc, code) => { const s = new Set(cur[rc]); s.has(code) ? s.delete(code) : s.add(code); setD({ ...cur, [rc]: [...s] }) }
  const save = async () => {
    try { for (const r of changed) await put(`/roles/${r.id}/permissions`, { permissions: d[r.code] }); setD(null); roles.reload(); say('Uburenganzira bwabitswe.') }
    catch (e) { say(e.message, 'bad') }
  }
  return (<Page crumb="Sisitemu yose" title="Uburenganzira n’inshingano" sub="Hitamo icyo buri ruhare rushobora gukora" actions={ok && <button className="primary" disabled={!changed.length} onClick={save}>Bika</button>}>
    <Card><div className="scroll"><table className="mx"><thead><tr><th>Uburenganzira</th>{ROLES.map(r => <th key={r}>{ROLE_LABEL[r]}</th>)}</tr></thead>
      <tbody>{perms.data.data.map((p, i, all) => (<Fragment key={p.code}>
        {(i === 0 || all[i - 1].group !== p.group) && <tr><td colSpan={ROLES.length + 1}><b>{p.group}</b></td></tr>}
        <tr><td>{p.label}</td>{ROLES.map(r => <td key={r}><input type="checkbox" style={{ width: 20, height: 20, minHeight: 0 }} checked={!!cur[r]?.includes(p.code)} disabled={!ok || r === 'SUPER_ADMIN'} onChange={() => flip(r, p.code)} aria-label={`${p.label} · ${ROLE_LABEL[r]}`} /></td>)}</tr></Fragment>))}</tbody></table></div></Card>
    <div className="note">Super Admin akomeza kugira ububasha bwose. Impinduka zikora ku bakoresha bose b’uruhare, kandi zandikwa mu audit log.</div></Page>)
}

// Settings: still demo data (no backend module yet)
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

// Audit: connected to the API
export function Audit() {
  const { user } = useApp(), [q, setQ] = useState(''), [act, setAct] = useState(''), [day, setDay] = useState('')
  const url = '/audit' + qs({ action: act, from: day && day + 'T00:00:00', to: day && day + 'T23:59:59', pageSize: 100 })
  const { data, error } = useFetch(url, [url])
  const rows = (data?.data || []).filter(a => !q || ((a.actor?.fullName || '') + a.action + (a.entity || '')).toLowerCase().includes(q.toLowerCase()))
  const at = a => new Date(a.at).toLocaleString('en-GB', { timeZone: 'Africa/Kigali' })
  return (<Page crumb="Sisitemu yose" title="Audit log" sub="Ibikorwa byose byakozwe n’abakoresha" actions={<button onClick={() => downloadCSV('audit.csv', ['Igihe', 'Umukoresha', 'Igikorwa', 'Ikintu', 'IP'], rows.map(a => [at(a), a.actor?.fullName || '', a.action, a.entity || '', a.ip || '']))}>Kuramo CSV</button>}>
    <div className="toolbar"><input value={q} onChange={e => setQ(e.target.value)} placeholder="Shakisha umukoresha cyangwa igikorwa" />
      <select value={act} onChange={e => setAct(e.target.value)}><option value="">Igikorwa</option><option value="auth.">Kwinjira / ijambo ry’ibanga</option><option value="user.">Abakoresha</option><option value="unit.">Inzego</option><option value="role.">Uburenganzira</option></select>
      <input type="date" value={day} onChange={e => setDay(e.target.value)} aria-label="Itariki" /><button onClick={() => { setQ(''); setAct(''); setDay('') }}>Siba</button></div>
    {user.role === 'SECTOR' && <div className="note" style={{ marginBottom: '1rem' }}>Umurenge ubona ibikorwa by’agace kawo gusa.</div>}
    {error && <p className="err">{error.message}</p>}
    <Card><Table size={10} rows={rows} cols={[['Igihe', at], ['Umukoresha', a => a.actor?.fullName || '—'], ['Igikorwa', a => <Pill s="SUBMITTED">{a.action}</Pill>], ['Ikintu', a => a.entity || '—'], ['IP', a => a.ip || '—']]} /></Card></Page>)
}