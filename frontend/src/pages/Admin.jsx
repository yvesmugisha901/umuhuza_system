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
  const [f, setF] = useState({ name: '', phone: '', email: '', role: 'VILLAGE', sector: '', cell: '', village: '', isibo: '', pw: 'Umc#' + Math.floor(1000 + Math.random() * 9000) }), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  if (!has('user.create')) return <Page title="Umukoresha mushya"><div className="note">Ntufite uburenganzira bwo gukora konti.</div></Page>
  const s = k => ({ value: f[k], onChange: e => setF({ ...f, [k]: e.target.value }) })
  const sectors = db.units.filter(u => u.type === 'SECTOR')
  const sec = f.sector || (sectors.length === 1 ? sectors[0].id : '') // a single sector is chosen for you
  const cells = db.units.filter(u => u.type === 'CELL' && u.parentId === sec), vills = db.units.filter(u => u.type === 'VILLAGE' && u.parentId === f.cell)
  const isibos = db.units.filter(u => u.type === 'ISIBO' && u.parentId === f.village)
  const cov = t => { const us = db.units.filter(u => u.type === t); return [us.filter(u => db.users.some(x => x.unitId === u.id && x.status === 'ACTIVE')).length, us.length] }
  const save = async e => {
    e.preventDefault()
    const slugId = f.role === 'ISIBO' ? f.isibo : f.role === 'VILLAGE' ? f.village : f.role === 'CELL' ? f.cell : f.role === 'SECTOR' ? sec : null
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
    {f.role !== 'SUPER_ADMIN' && <Field label="Umurenge *"><select value={sec} onChange={e => setF({ ...f, sector: e.target.value, cell: '', village: '', isibo: '' })}><option value="">Hitamo…</option>{sectors.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>}
    {['CELL', 'VILLAGE', 'ISIBO'].includes(f.role) && <Field label="Akagari *"><select value={f.cell} onChange={e => setF({ ...f, cell: e.target.value, village: '', isibo: '' })} disabled={!sec}><option value="">Hitamo…</option>{cells.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>}
    {['VILLAGE', 'ISIBO'].includes(f.role) && <Field label="Umudugudu *"><select value={f.village} onChange={e => setF({ ...f, village: e.target.value, isibo: '' })} disabled={!f.cell}><option value="">Hitamo…</option>{vills.map(v => <option key={v.id} value={v.id}>{v.name}{f.role === 'VILLAGE' && !db.users.some(x => x.unitId === v.id) ? ' ⚠ nta mukoresha' : ''}</option>)}</select></Field>}
    {f.role === 'ISIBO' && <Field label="Isibo *"><select {...s('isibo')} disabled={!f.village}><option value="">Hitamo…</option>{isibos.map(x => <option key={x.id} value={x.id}>{x.name}{db.users.some(u => u.unitId === x.id) ? '' : ' ⚠ nta mukoresha'}</option>)}</select></Field>}
    <Field label="Ijambo ry’agateganyo"><input {...s('pw')} /></Field>{err && <p className="err full" role="alert">{err}</p>}
    <div className="row full"><button className="primary" disabled={busy}>{busy ? 'Biraje…' : 'Bika'}</button><button type="button" onClick={() => nav(-1)}>Hagarika</button></div></form>
    <Card title="Ibikenewe ku nzego (nibura 1)">{[['Umurenge', 'SECTOR'], ['Utugari', 'CELL'], ['Imidugudu', 'VILLAGE'], ['Ibisibo', 'ISIBO']].map(([l, t]) => { const [a, b] = cov(t); return <div className="cov" key={t}><span>{l}</span><b className={a < b ? 'warn' : ''}>{a}/{b} {a < b ? '⚠' : '✓'}</b></div> })}</Card></div></Page>)
}

// Units: connected to the API
// Umurenge has no parent; Akagari belongs to an Umurenge, Umudugudu to an Akagari, Isibo to an Umudugudu.
const LEVEL = { SECTOR: 'Umurenge', CELL: 'Akagari', VILLAGE: 'Umudugudu', ISIBO: 'Isibo' }

export function Units() {
  const { db, user, full, reload, say } = useApp(), ok = full('units')
  const [f, setF] = useState({ type: 'VILLAGE', name: '', sector: '', cell: '', village: '' })
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false), [show, setShow] = useState('')
  const of = t => db.units.filter(u => u.type === t), kids = id => db.units.filter(u => u.parentId === id)
  const n = id => db.users.filter(u => u.unitId === id && u.status === 'ACTIVE').length
  const sectors = of('SECTOR')
  const sec = f.sector || (sectors.length === 1 ? sectors[0].id : '') // a single sector is chosen for you
  const cellOpts = kids(sec).filter(u => u.type === 'CELL'), villOpts = kids(f.cell).filter(u => u.type === 'VILLAGE')
  const types = user.role === 'SUPER_ADMIN' ? ['SECTOR', 'CELL', 'VILLAGE', 'ISIBO'] : ['CELL', 'VILLAGE', 'ISIBO']
  const needSector = ['CELL', 'VILLAGE', 'ISIBO'].includes(f.type), needCell = ['VILLAGE', 'ISIBO'].includes(f.type), needVillage = f.type === 'ISIBO'

  const run = async (fn, msg) => { try { await fn(); await reload(); say(msg) } catch (e) { say(e.message, 'bad') } }
  const rename = u => { const v = window.prompt('Izina rishya:', u.name); if (!v || !v.trim() || v.trim() === u.name) return; run(() => patch(`/units/${u.apiId}`, { name: v.trim() }), 'Byahinduwe.') }

  const add = async e => {
    e.preventDefault()
    const name = f.name.trim()
    if (!name) return setErr('Andika izina ry’urwego.')
    const parentSlug = f.type === 'CELL' ? sec : f.type === 'VILLAGE' ? f.cell : f.type === 'ISIBO' ? f.village : null
    if (f.type !== 'SECTOR' && !parentSlug) return setErr('Hitamo urwego rubarizwamo: ' + (f.type === 'CELL' ? 'Umurenge' : f.type === 'VILLAGE' ? 'Akagari' : 'Umudugudu') + '.')
    const parent = parentSlug && db.units.find(u => u.id === parentSlug)
    setBusy(true); setErr('')
    try {
      await post('/units', { type: f.type, name, parentId: parent ? parent.apiId : null })
      await reload(); say(LEVEL[f.type] + ' ' + name + ' cyongeweho. Ongeraho umukoresha warwo.')
      setF({ ...f, name: '' })
    } catch (e2) { setErr(e2.details?.[0] ? `${e2.message}: ${e2.details[0].message}` : e2.message) } finally { setBusy(false) }
  }

  const pill = id => <span className={'pill ' + (n(id) ? 'ok' : 'wait')}>{n(id)} {n(id) ? '●' : '⚠'} ukoresha</span>
  const line = v => (<div key={v.id}><span>{v.name}</span><span className="row">{pill(v.id)}{ok && <button className="mini" onClick={() => rename(v)}>Hindura</button>}</span></div>)
  const village = v => { const is = kids(v.id); return (
    <details key={v.id} className="un-v"><summary><span>{v.name} <small className="muted">({is.length} isibo)</small></span>
      <span className="row">{pill(v.id)}{ok && <button className="mini" onClick={e => { e.preventDefault(); rename(v) }}>Hindura</button>}</span></summary>
      <div className="list">{is.length ? is.map(line) : <p className="muted">Nta sibo ririho.</p>}</div></details>) }
  const cellCard = c => { const vs = kids(c.id); return (
    <Card key={c.id} title={`Akagari ka ${c.name} (${vs.length})`} right={<span className="row">{pill(c.id)}{ok && <button className="mini" onClick={() => rename(c)}>Hindura</button>}</span>}>
      {vs.length ? vs.map(village) : <p className="muted">Nta mudugudu urimo.</p>}</Card>) }

  const select = (label, value, onChange, opts, ph, disabled) => (
    <Field label={label}><select value={value} onChange={onChange} disabled={disabled}><option value="">{ph}</option>{opts.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</select></Field>)

  return (<Page crumb="Umurenge › Utugari › Imidugudu › Ibisibo" title="Inzego (Units)" sub="Gucunga imiterere y’ubuyobozi">
    {ok && <form className="card un-form" onSubmit={add}>
      <Field label="Ubwoko"><select value={f.type} onChange={e => setF({ ...f, type: e.target.value })}>{types.map(t => <option key={t} value={t}>{LEVEL[t]}</option>)}</select></Field>
      <Field label="Izina"><input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder={'Izina ry’' + LEVEL[f.type].toLowerCase() + ' rishya'} /></Field>
      {needSector && select('Umurenge ibarizwamo *', sec, e => setF({ ...f, sector: e.target.value, cell: '', village: '' }), sectors, 'Hitamo umurenge')}
      {needCell && select('Akagari ibarizwamo *', f.cell, e => setF({ ...f, cell: e.target.value, village: '' }), cellOpts, sec ? 'Hitamo akagari' : 'Banza uhitemo umurenge', !sec)}
      {needVillage && select('Umudugudu ibarizwamo *', f.village, e => setF({ ...f, village: e.target.value }), villOpts, f.cell ? 'Hitamo umudugudu' : 'Banza uhitemo akagari', !f.cell)}
      <button className="primary" disabled={busy}>{busy ? 'Biraje…' : '+ Ongeraho urwego'}</button>
      {err && <p className="err" role="alert">{err}</p>}
    </form>}

    {sectors.length > 1 && <div className="un-bar"><span className="muted">Reba:</span>
      <select value={show} onChange={e => setShow(e.target.value)} aria-label="Umurenge"><option value="">Imirenge yose</option>{sectors.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>}

    {sectors.length
      ? sectors.filter(s => !show || s.id === show).map(s => { const cs = kids(s.id); return (
          <section key={s.id} className="un-sector">
            <header className="un-h"><h3>Umurenge wa {s.name}</h3><span className="row">{pill(s.id)}{ok && <button className="mini" onClick={() => rename(s)}>Hindura</button>}</span></header>
            {cs.length ? <div className="grid g2">{cs.map(cellCard)}</div> : <p className="muted">Nta kagari karimo. Ongeraho akagari hejuru.</p>}
          </section>) })
      : <div className="grid g2">{of('CELL').length ? of('CELL').map(cellCard) : <Card title="Umudugudu wawe">{of('VILLAGE').map(village)}</Card>}</div>}
  </Page>)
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