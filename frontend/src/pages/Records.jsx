import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useApp, TODAY } from '../lib/store.jsx'
import { post, patch } from '../lib/api.js'
import { Page, Card, Field, Pill, Table, Tabs } from '../components/ui.jsx'

const fmt = e => (e.details?.[0] ? `${e.message}: ${e.details[0].message}` : e.message)

// Name of the sector the signed-in user belongs to ('' for Super Admin).
function useSector() {
  const { user, unit } = useApp()
  let u = user.unitId ? unit(user.unitId) : null
  for (let i = 0; u && u.type !== 'SECTOR' && u.parentId && i < 4; i++) u = unit(u.parentId)
  return u && u.type === 'SECTOR' ? u.name : ''
}

// Villages the current user may pick from (an isibo leader only has their own village).
const villOpts = (db, scope, user, unit) => user.role === 'ISIBO'
  ? db.units.filter(u => u.id === unit(user.unitId).parentId)
  : db.units.filter(u => u.type === 'VILLAGE' && scope([{ villageId: u.id, cellId: u.parentId }]).length)

export function LocationPick({ cell, village, isibo, onChange }) {
  const { user, db, unit } = useApp()
  const iso = user.role === 'ISIBO', myVillage = iso ? unit(user.unitId).parentId : null
  const cells = db.units.filter(u => u.type === 'CELL' && (user.role === 'CELL' ? u.id === user.unitId : user.role === 'VILLAGE' ? u.id === unit(user.unitId).parentId : iso ? u.id === unit(myVillage).parentId : true))
  const vills = db.units.filter(u => u.type === 'VILLAGE' && u.parentId === cell && (user.role === 'VILLAGE' ? u.id === user.unitId : iso ? u.id === myVillage : true))
  const isibos = db.units.filter(u => u.type === 'ISIBO' && u.parentId === village && (!iso || u.id === user.unitId))
  const lockC = cells.length === 1, lockV = user.role === 'VILLAGE' || iso
  return (<><Field label="Umurenge *"><input value={(cell && unit(unit(cell)?.parentId)?.name) || '—'} disabled /></Field>
    <Field label="Akagari *"><select value={cell} disabled={lockC} onChange={e => onChange(e.target.value, '', '')}><option value="">Hitamo akagari</option>{cells.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
    <Field label="Umudugudu *"><select value={village} disabled={lockV || !cell} onChange={e => onChange(cell, e.target.value, '')}><option value="">{cell ? 'Hitamo umudugudu' : 'Banza uhitemo akagari'}</option>{vills.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select></Field>
    <Field label={'Isibo' + (iso ? ' *' : '')}><select value={isibo || ''} disabled={iso || !village} onChange={e => onChange(cell, village, e.target.value)}><option value="">{village ? 'Hitamo isibo' : 'Banza uhitemo umudugudu'}</option>{isibos.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field></>)
}
const initLoc = (user, unit) => user.role === 'ISIBO' ? [unit(unit(user.unitId).parentId).parentId, unit(user.unitId).parentId, user.unitId]
  : user.role === 'VILLAGE' ? [unit(user.unitId).parentId, user.unitId, ''] : user.role === 'CELL' ? [user.unitId, '', ''] : ['', '', '']

export function Residents() {
  const { user, db, scope, unit, full, has, lvl, reload, say } = useApp()
  const sector = useSector() || 'Umurenge'
  const [q, setQ] = useState(''), [sex, setSex] = useState(''), [vf, setVf] = useState(''), [sel, setSel] = useState(null), [tab, setTab] = useState('info'), [edit, setEdit] = useState({})
  const all = scope(db.residents).filter(r => r.status !== 'DELETED')
  const rows = all.filter(r => (r.name + r.phone + unit(r.villageId).name).toLowerCase().includes(q.toLowerCase()) && (!sex || r.sex === sex) && (!vf || r.villageId === vf))
  const r = all.find(x => x.id === sel), canEdit = full('resident.write')
  const vOpts = villOpts(db, scope, user, unit), lockV = user.role === 'VILLAGE' || user.role === 'ISIBO'
  const pick = x => { setSel(x.id); setEdit({ phone: x.phone, household: x.household }); setTab('info') }
  const run = async (fn, msg) => { try { await fn(); await reload(); say(msg) } catch (e) { say(fmt(e), 'bad') } }
  const save = () => run(() => patch(`/residents/${r.id}`, { phone: edit.phone || null, household: edit.household || null }), 'Byabitswe.')
  const del = () => { if (!window.confirm('Gusiba ' + r.name + '? Bizandikwa mu audit log.')) return; run(async () => { await post(`/residents/${r.id}/delete`); setSel(null) }, 'Umuturage yasibwe.') }
  const ask = () => run(() => post(`/residents/${r.id}/delete-request`), 'Ubusabe bwoherejwe ku Murenge.')
  const nid = !r ? '' : lvl('id.view') === 2 ? r.nid : lvl('id.view') === 1 ? '•••• •••• ••• ' + r.nid.slice(-4) : '•••• •••• ••• (bihishwe)'
  const crumb = user.role === 'ISIBO' ? 'Reba: ' + unit(unit(user.unitId).parentId).name + ' ▾ ' + unit(user.unitId).name + ' (bigarukira ku isibo ryawe)'
    : user.role === 'VILLAGE' ? 'Reba: ' + sector + ' ▾ ' + unit(unit(user.unitId).parentId).name + ' ▾ ' + unit(user.unitId).name + ' (bigarukira ku rwego rwawe)' : sector
  return (<Page crumb={crumb} title="Abaturage" sub="Kwandika no gushakisha abaturage" actions={canEdit && <Link className="btn primary" to="/abaturage/new">+ Andika umuturage</Link>}>
    <div className="toolbar t4"><input value={q} onChange={e => setQ(e.target.value)} placeholder="Shakisha amazina, telefoni cyangwa umudugudu" aria-label="Shakisha" />
      <select value={vf} onChange={e => setVf(e.target.value)} disabled={lockV}><option value="">Imidugudu yose</option>{vOpts.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select>
      <select value={sex} onChange={e => setSex(e.target.value)}><option value="">Igitsina</option><option value="F">Gore</option><option value="M">Gabo</option></select>
      <button onClick={() => { setQ(''); setSex(''); setVf('') }}>Siba amashungura</button></div>
    <div className="grid side"><Card><Table size={8} sel={sel} onRow={pick} rows={rows} cols={[['Amazina', x => <b>{x.name}</b>], ['Akagari', x => unit(x.cellId).name], ['Umudugudu', x => unit(x.villageId).name], ['Isibo', x => x.isiboId ? unit(x.isiboId).name : '—'], ['Telefoni', x => x.phone], ['Ibikorwa', x => <span className="row"><button className="mini" onClick={e => { e.stopPropagation(); pick(x) }}>Reba</button>{canEdit && <button className="mini" onClick={e => { e.stopPropagation(); pick(x) }}>Hindura</button>}</span>]]} empty="Nta muturage uboneka." /></Card>
      <Card title="Amakuru y’umuturage">{!r ? <p className="empty">Hitamo umuturage kugira ngo urebe amakuru ye.</p> : (<>
        <p><b>{r.name}</b> {r.deleteRequested && <Pill s="SUBMITTED">Yasabiwe gusibwa</Pill>}</p>
        <Tabs value={tab} onChange={setTab} tabs={[['info', 'Amakuru'], ['home', 'Urugo'], ['docs', 'Ibyangombwa'], ['cases', 'Ibibazo']]} />
        {tab === 'info' && <div className="grid"><Field label="Telefoni"><input value={edit.phone || ''} disabled={!canEdit} onChange={e => setEdit({ ...edit, phone: e.target.value })} /></Field>
          <Field label="Indangamuntu"><input value={nid} disabled /></Field><Field label="Umudugudu"><input value={unit(r.villageId).name} disabled /></Field>
          <Field label="Isibo"><input value={r.isiboId ? unit(r.isiboId).name : '—'} disabled /></Field>
          <Field label="Itariki y’amavuko"><input value={r.dob} disabled /></Field>
          <div className="row">{canEdit && <button className="primary" onClick={save}>Hindura</button>}
            {has('resident.delete_approve') ? <button className="danger" onClick={del}>Siba</button> : has('resident.delete_request') && <button className="danger" disabled={r.deleteRequested} onClick={ask}>Saba gusiba</button>}</div></div>}
        {tab === 'home' && <div className="grid"><Field label="Urugo / Umuryango"><input value={edit.household || ''} disabled={!canEdit} onChange={e => setEdit({ ...edit, household: e.target.value })} /></Field>
          <p className="muted">Abandi mu rugo: {all.filter(x => x.household && x.household === r.household && x.id !== r.id).map(x => x.name).join(', ') || 'nta wundi'}</p>{canEdit && <button className="primary" onClick={save}>Bika</button>}</div>}
        {tab === 'docs' && <div className="list">{db.documents.filter(d => d.resident === r.name).map(d => <div key={d.id}><span>{d.type} · {d.ref}</span><Pill s={d.status} /></div>)}{!db.documents.some(d => d.resident === r.name) && <p className="empty">Nta cyangombwa.</p>}</div>}
        {tab === 'cases' && <div className="list">{db.cases.filter(c => c.resident === r.name).map(c => <div key={c.id}><span>{c.text}</span><Pill s={c.status} /></div>)}{!db.cases.some(c => c.resident === r.name) && <p className="empty">Nta kibazo.</p>}</div>}</>)}</Card></div></Page>)
}

export function ResidentForm() {
  const { user, unit, reload, say } = useApp(); const nav = useNavigate()
  const sector = useSector() || 'Umurenge'
  const blank = () => { const [c, v, i] = initLoc(user, unit); return { name: '', nid: '', phone: '', dob: '', sex: '', marital: '', household: '', cell: c, village: v, isibo: i } }
  const [f, setF] = useState(blank), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const s = k => ({ value: f[k], onChange: e => setF({ ...f, [k]: e.target.value }) })
  const save = again => async e => {
    e.preventDefault()
    if (!f.name.trim() || !f.cell || !f.village) return setErr('Amazina, Akagari n’Umudugudu biba ngombwa.')
    if (user.role === 'ISIBO' && !f.isibo) return setErr('Isibo riba ngombwa.')
    if (f.nid && !/^\d{16}$/.test(f.nid)) return setErr('Indangamuntu igomba kuba imibare 16.')
    if (f.dob > TODAY) return setErr('Itariki y’amavuko ntishobora kuba mu gihe kizaza.')
    setBusy(true); setErr('')
    try {
      await post('/residents', { fullName: f.name.trim(), nid: f.nid || null, phone: f.phone || null, dob: f.dob || null, sex: f.sex || null, marital: f.marital || null, household: f.household || null, villageId: unit(f.village).apiId || null, isiboId: f.isibo || null })
      await reload(); say('Umuturage yabitswe.')
      again ? setF(blank()) : nav('/abaturage')
    } catch (e2) { setErr(e2.code === 'DUPLICATE' ? 'Asa n’uwanditswe. Ntushobora kwiyandikisha kabiri. (' + e2.message + ')' : fmt(e2)) } finally { setBusy(false) }
  }
  const crumb = user.role === 'ISIBO' ? `${unit(unit(user.unitId).parentId).name} › ${unit(user.unitId).name}`
    : user.role === 'VILLAGE' ? `${sector} › ${unit(unit(user.unitId).parentId).name} › ${unit(user.unitId).name}` : sector
  return (<Page crumb={crumb} title="Andika umuturage" sub="Fomu y’umuturage">
    <div className="grid side"><form className="card form" onSubmit={save(false)}>
      <Field label="Amazina yose *"><input {...s('name')} /></Field><Field label="Indangamuntu (ibanga)"><input {...s('nid')} inputMode="numeric" maxLength={16} placeholder="Imibare 16" /></Field>
      <Field label="Telefoni"><input {...s('phone')} inputMode="tel" /></Field><Field label="Itariki y’amavuko"><input type="date" max={TODAY} {...s('dob')} /></Field>
      <Field label="Igitsina"><select {...s('sex')}><option value="">Hitamo</option><option value="F">Gore</option><option value="M">Gabo</option></select></Field>
      <Field label="Imiterere y’ubuzima"><select {...s('marital')}><option value="">Hitamo</option><option>Ingaragu</option><option>Yashyingiwe</option><option>Yapfushije</option></select></Field>
      <LocationPick cell={f.cell} village={f.village} isibo={f.isibo} onChange={(c, v, i) => setF({ ...f, cell: c, village: v, isibo: i })} />
      <Field label="Urugo / Umuryango"><input {...s('household')} /></Field>
      {err && <p className="err full" role="alert">{err}</p>}
      <div className="row full"><button className="primary" disabled={busy}>{busy ? 'Biraje…' : 'Bika'}</button><button type="button" disabled={busy} onClick={save(true)}>Bika ushyire undi</button><button type="button" onClick={() => nav(-1)}>Hagarika</button></div></form>
      <div><div className="note">Ugenzura ko izina n’indangamuntu bitaramenyekana mbere yo kubika, kugira ngo hatabaho kwiyandikisha kabiri.</div>
        <Card title="Ububasha"><div className="list"><div><span>Isibo</span><Pill s="ISSUED">Yandika</Pill></div><div><span>Umudugudu</span><Pill s="ISSUED">Yandika</Pill></div><div><span>Akagari</span><Pill s="SUBMITTED">Reba, kosora</Pill></div><div><span>Umurenge</span><Pill s="SUBMITTED">Reba, kosora</Pill></div></div></Card></div></div></Page>)
}

export function Moves() {
  const { user, db, scope, unit, full, reload, say } = useApp()
  const sector = useSector() || 'Umurenge'
  const myVillage = user.role === 'VILLAGE' ? user.unitId : user.role === 'ISIBO' ? unit(user.unitId).parentId : ''
  const [type, setType] = useState('IN'), [f, setF] = useState({ name: '', type: 'IN', village: myVillage, date: '', place: '' }), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const rows = scope(db.moves).filter(m => m.type === type), vOpts = villOpts(db, scope, user, unit)
  const s = k => ({ value: f[k], onChange: e => setF({ ...f, [k]: e.target.value }) })
  const add = async e => {
    e.preventDefault()
    if (!f.name.trim() || !f.village || !f.date) return setErr('Amazina, umudugudu n’itariki biba ngombwa.')
    if (f.date > TODAY) return setErr('Itariki ntishobora kuba mu gihe kizaza.')
    setBusy(true); setErr('')
    try {
      await post('/moves', { fullName: f.name.trim(), type: f.type, date: f.date, place: f.place || null, villageId: unit(f.village).apiId || null, isiboId: user.role === 'ISIBO' ? user.unitId : null })
      await reload(); say('Iyimuka ryabitswe.'); setType(f.type); setF({ ...f, name: '', date: '', place: '' })
    } catch (e2) { setErr(fmt(e2)) } finally { setBusy(false) }
  }
  return (<Page crumb={sector} title="Kwimuka" sub={`Abimukiye muri ${sector} n’abahavuye`}>
    <Tabs value={type} onChange={setType} tabs={[['IN', 'Yimukiye hano'], ['OUT', 'Yimutse hano']]} />
    <div className="grid side"><Card><Table rows={rows} cols={[['Amazina', m => <b>{m.name}</b>], ['Ubwoko', m => <Pill s={m.type} />], ['Umudugudu', m => unit(m.villageId).name], ['Itariki', m => m.date], ['Aho avuye / ajya', m => m.place || '—']]} /></Card>
      {full('move.write') && <form className="card" onSubmit={add}><h3 style={{ marginBottom: '.8rem' }}>Andika iyimuka</h3><div className="grid">
        <Field label="Amazina *"><input {...s('name')} /></Field><Field label="Ubwoko"><select {...s('type')}><option value="IN">Yimukiye hano</option><option value="OUT">Yimutse hano</option></select></Field>
        <Field label="Umudugudu *"><select {...s('village')} disabled={user.role === 'VILLAGE' || user.role === 'ISIBO'}><option value="">Hitamo…</option>{vOpts.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select></Field>
        <Field label="Itariki *"><input type="date" max={TODAY} {...s('date')} /></Field><Field label="Aho avuye cyangwa ajya"><input {...s('place')} /></Field>
        {err && <p className="err" role="alert">{err}</p>}<button className="primary" disabled={busy}>{busy ? 'Biraje…' : 'Bika'}</button></div></form>}</div></Page>)
}

export function Incoming() {
  const { user, db, scope, unit, full, reload, say } = useApp()
  const sector = useSector() || 'Umurenge'
  const [q, setQ] = useState(''), [vf, setVf] = useState(''), [st, setSt] = useState('')
  const rows = scope(db.incoming).filter(i => (i.name + unit(i.villageId).name).toLowerCase().includes(q.toLowerCase()) && (!vf || i.villageId === vf) && (!st || i.status === st))
  const vOpts = villOpts(db, scope, user, unit)
  const decide = async (i, status) => {
    let note = ''; if (status === 'REJECTED') { note = window.prompt('Impamvu yo kwanga (ngombwa):'); if (!note) return }
    try { await post(`/incoming/${i.id}/decide`, { status, note: note || null }); await reload(); say(status === 'VERIFIED' ? 'Uwinjiye yagenzuwe.' : 'Uwinjiye yanzwe.') }
    catch (e) { say(fmt(e), 'bad') }
  }
  return (<Page crumb={sector} title="Abinjiye mu midugudu" sub="Abantu bashya bimukiye mu midugudu" actions={full('move.write') && <Link className="btn primary" to="/abinjiye/new">+ Andika uwinjiye</Link>}>
    <div className="toolbar t4"><input value={q} onChange={e => setQ(e.target.value)} placeholder="Shakisha amazina, akagari cyangwa umudugudu" /><select value={vf} onChange={e => setVf(e.target.value)}><option value="">Umudugudu</option>{vOpts.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select>
      <select value={st} onChange={e => setSt(e.target.value)}><option value="">Imiterere</option><option value="SUBMITTED">Gitegereje</option><option value="VERIFIED">Cyagenzuwe</option><option value="REJECTED">Cyanzwe</option></select><button onClick={() => { setQ(''); setVf(''); setSt('') }}>Siba</button></div>
    <Card><Table rows={rows} cols={[['Amazina', i => <b>{i.name}</b>], ['Telefoni', i => i.phone], ['Akagari', i => unit(i.cellId).name], ['Umudugudu', i => unit(i.villageId).name], ['Isibo', i => i.isiboId ? unit(i.isiboId).name : '—'], ['Itariki', i => i.date], ['Aho yaturutse', i => i.from], ['Impamvu', i => i.reason], ['Imiterere', i => <Pill s={i.status} />],
      ['Ibikorwa', i => i.status === 'SUBMITTED' && full('incoming.verify') ? <span className="row"><button className="mini" onClick={() => decide(i, 'VERIFIED')}>Genzura</button><button className="mini" onClick={() => decide(i, 'REJECTED')}>Anga</button></span> : '—']]} /></Card></Page>)
}

export function IncomingForm() {
  const { user, db, unit, reload, say } = useApp(); const nav = useNavigate()
  const sector = useSector() || 'Umurenge'
  const [step, setStep] = useState(1), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [f, setF] = useState(() => { const [c, v, i] = initLoc(user, unit); return { name: '', phone: '', cell: c, village: v, isibo: i, date: '', from: '', reason: '' } })
  const s = k => ({ value: f[k], onChange: e => setF({ ...f, [k]: e.target.value }) })
  const next = () => {
    if (step === 1 && !f.name.trim()) return setErr('Andika amazina y’uwinjiye.')
    if (step === 2 && (!f.cell || !f.village || !f.date)) return setErr('Akagari, umudugudu n’itariki biba ngombwa.')
    if (step === 2 && f.date > TODAY) return setErr('Itariki ntishobora kuba mu gihe kizaza.')
    setErr(''); setStep(step + 1)
  }
  const save = async () => {
    setBusy(true); setErr('')
    try {
      await post('/incoming', { fullName: f.name.trim(), phone: f.phone || null, date: f.date, fromPlace: f.from || null, reason: f.reason || null, villageId: unit(f.village).apiId || null, isiboId: f.isibo || null })
      await reload(); say('Byoherejwe ku Kagari kugenzurwa.'); nav('/abinjiye')
    } catch (e) { setErr(fmt(e)) } finally { setBusy(false) }
  }
  const names = ['Umuntu', 'Aho aherereye', 'Ibisobanuro']
  return (<Page crumb={sector} title="Andika uwinjiye mu mudugudu" sub={`Intambwe ${step} muri 3 · ${names[step - 1]}`}>
    <div className="steps">{names.map((n, i) => <span key={n} className={i + 1 <= step ? 'on' : ''}>{i + 1} {n}{i + 1 < step ? ' ✓' : ''}</span>)}</div>
    <div className="grid side"><div className="card form">
      {step === 1 && <><Field label="Amazina *"><input {...s('name')} autoFocus /></Field><Field label="Telefoni"><input {...s('phone')} inputMode="tel" /></Field></>}
      {step === 2 && <><LocationPick cell={f.cell} village={f.village} isibo={f.isibo} onChange={(c, v, i) => setF({ ...f, cell: c, village: v, isibo: i })} /><Field label="Itariki yagezeho *"><input type="date" max={TODAY} {...s('date')} /></Field><Field label="Aho yaturutse" full><input {...s('from')} placeholder="Umurenge / Akagari / Umudugudu" /></Field></>}
      {step === 3 && <><Field label="Impamvu yo kwimuka"><select {...s('reason')}><option value="">Hitamo</option>{db.settings.reasons.filter(r => r[1]).map(r => <option key={r[0]}>{r[0]}</option>)}</select></Field>
        <div className="full note">Reba: <b>{f.name}</b> → {unit(f.village).name}, {f.date}. Nyuma yo kubika, bijya ku Kagari kugenzurwa.</div></>}
      {err && <p className="err full" role="alert">{err}</p>}
      <div className="row full" style={{ justifyContent: 'space-between' }}><button onClick={() => step === 1 ? nav(-1) : setStep(step - 1)}>‹ Subira inyuma</button>{step < 3 ? <button className="primary" onClick={next}>Komeza</button> : <button className="primary" disabled={busy} onClick={save}>{busy ? 'Biraje…' : 'Bika uwinjiye'}</button>}</div></div>
      <div className="note"><b>Amategeko:</b> Akagari n’umudugudu biba ngombwa; itariki ntishobora kuba mu gihe kizaza. Nyuma yo kubika, bijya ku Kagari kugenzurwa.</div></div></Page>)
}