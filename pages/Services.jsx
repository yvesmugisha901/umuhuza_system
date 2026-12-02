import { useState } from 'react'
import { useApp, uid, TODAY } from '../lib/store.jsx'
import { Page, Card, Field, Pill, Table, Stat, LineChart, BarChart, downloadCSV } from '../components/ui.jsx'

const COLS = [['SUBMITTED', 'Gitegereje'], ['CELL_VERIFIED', 'Cyagenzuwe'], ['ISSUED', 'Cyatanzwe'], ['REJECTED', 'Cyanzwe']]
export function Documents() {
  const { user, db, set, scope, unit, full, log, say } = useApp()
  const [open, setOpen] = useState(false), [f, setF] = useState({ resident: '', type: '' }), [err, setErr] = useState('')
  const docs = scope(db.documents), people = scope(db.residents).filter(r => r.status === 'ACTIVE')
  const move = (d, status, label) => {
    let note = ''; if (status === 'REJECTED') { note = window.prompt('Impamvu yo kwanga (ngombwa):'); if (!note) return }
    set('documents', l => l.map(x => x.id === d.id ? { ...x, status, history: [...x.history, status === 'REJECTED' ? 'Cyanzwe: ' + note : label] } : x)); log(status === 'REJECTED' ? 'REJECT' : 'APPROVE', `${label} ${d.ref}`, d); say(status === 'REJECTED' ? 'Ubusabe bwanzwe.' : 'Byakozwe.')
  }
  const create = e => {
    e.preventDefault(); const r = people.find(p => p.id === f.resident)
    if (!r || !f.type) return setErr('Hitamo umuturage n’ubwoko bw’icyangombwa.')
    const ref = 'UMC-' + String(db.documents.length + 1).padStart(4, '0')
    set('documents', l => [{ id: uid('d'), ref, type: f.type, resident: r.name, villageId: r.villageId, cellId: r.cellId, date: TODAY, status: 'SUBMITTED', history: ['Cyatanzwe n’Umudugudu'] }, ...l])
    log('CREATE', 'Ubusabe ' + ref, r); say('Ubusabe bwoherejwe: ' + ref); setOpen(false); setErr(''); setF({ resident: '', type: '' })
  }
  const actions = d => {
    const out = [], cellOk = full('doc.verify') && ['CELL', 'SUPER_ADMIN'].includes(user.role), secOk = full('doc.approve')
    if (d.status === 'SUBMITTED' && cellOk) out.push(['Genzura', () => move(d, 'CELL_VERIFIED', 'Cyagenzuwe n’Akagari')], ['Anga', () => move(d, 'REJECTED')])
    if (d.status === 'CELL_VERIFIED' && secOk) out.push(['Emeza ugutange', () => move(d, 'ISSUED', 'Cyatanzwe n’Umurenge')], ['Anga', () => move(d, 'REJECTED')])
    if (d.status === 'ISSUED') out.push(['Capa', () => window.print()])
    return out
  }
  return (<Page crumb="Gisozi" title="Ibyangombwa" sub="Kwakira no gukurikirana ubusabe" actions={full('doc.request') && <button className="primary" onClick={() => setOpen(!open)}>+ Ubusabe bushya</button>}>
    <div className="steps"><span className="on">Umudugudu atanga</span><span className="on">Akagari kigenzura</span><span className="on">Umurenge cyemeza</span><span className="on">Cyatanzwe</span></div>
    {open && <form className="card form" onSubmit={create}><Field label="Umuturage *"><select value={f.resident} onChange={e => setF({ ...f, resident: e.target.value })}><option value="">Hitamo…</option>{people.map(p => <option key={p.id} value={p.id}>{p.name} · {unit(p.villageId).name}</option>)}</select></Field>
      <Field label="Ubwoko bw’icyangombwa *"><select value={f.type} onChange={e => setF({ ...f, type: e.target.value })}><option value="">Hitamo…</option>{db.settings.docTypes.filter(t => t[1]).map(t => <option key={t[0]}>{t[0]}</option>)}</select></Field>
      {err && <p className="err full">{err}</p>}<div className="row full"><button className="primary">Ohereza ubusabe</button><button type="button" onClick={() => setOpen(false)}>Hagarika</button></div></form>}
    <div className="kanban">{COLS.map(([k, l]) => { const items = docs.filter(d => d.status === k); return (<div className="col" key={k}><h3>{l}<span className="pill wait">{items.length}</span></h3>
      {items.map(d => (<div className="kc" key={d.id}><b>{d.type}</b><span>{d.resident} · {unit(d.villageId).name}</span><span className="muted">{d.date}</span><span className="pill wait" style={{ alignSelf: 'flex-start' }}>{d.ref}</span>
        <details><summary className="muted" style={{ cursor: 'pointer' }}>Amateka</summary>{d.history.map((h, i) => <div key={i} className="muted">• {h}</div>)}</details>
        <div className="row">{actions(d).map(a => <button key={a[0]} className="mini" onClick={a[1]}>{a[0]}</button>)}</div></div>))}
      {!items.length && <p className="empty">Nta busabe.</p>}</div>) })}</div></Page>)
}

const LEVEL = { OPEN: 'VILLAGE', ESCALATED_TO_CELL: 'CELL', ESCALATED_TO_SECTOR: 'SECTOR' }, NEXT = { OPEN: ['ESCALATED_TO_CELL', 'Akagari'], ESCALATED_TO_CELL: ['ESCALATED_TO_SECTOR', 'Umurenge'] }
export function Cases() {
  const { user, db, set, scope, unit, full, can, log, say } = useApp()
  const [q, setQ] = useState(''), [st, setSt] = useState(''), [sel, setSel] = useState(null), [open, setOpen] = useState(false), [f, setF] = useState({ resident: '', text: '' })
  const rows = scope(db.cases).filter(c => (c.resident + c.text).toLowerCase().includes(q.toLowerCase()) && (!st || c.status === st)), c = db.cases.find(x => x.id === sel)
  const mine = c && (user.role === 'SUPER_ADMIN' || user.role === LEVEL[c.status])
  const upd = (fn, a, m) => { set('cases', l => l.map(x => x.id === c.id ? fn(x) : x)); log(a, m + ' · ' + c.text, c); say(m) }
  const esc = () => upd(x => ({ ...x, status: NEXT[x.status][0], events: [...x.events, ['Cyoherejwe', NEXT[x.status][1], TODAY]] }), 'ESCALATE', 'Cyoherejwe hejuru')
  const res = () => upd(x => ({ ...x, status: 'RESOLVED', events: [...x.events, ['Cyakemuwe', user.role, TODAY]] }), 'RESOLVE', 'Cyakemuwe')
  const people = scope(db.residents)
  const create = e => { e.preventDefault(); const r = people.find(p => p.id === f.resident); if (!r || !f.text.trim()) return say('Hitamo umuturage wandike ikibazo.', 'bad')
    const n = { id: uid('c'), resident: r.name, villageId: r.villageId, cellId: r.cellId, date: TODAY, status: 'OPEN', text: f.text.trim(), events: [['Cyandikwe', 'Umudugudu', TODAY]] }
    set('cases', l => [n, ...l]); log('CREATE', 'Ikibazo: ' + n.text, r); say('Ikibazo cyabitswe.'); setOpen(false); setF({ resident: '', text: '' }); setSel(n.id) }
  return (<Page crumb="Gisozi" title="Ibibazo by’abaturage" sub="Kwakira, kohereza no gukemura ibibazo" actions={full('case.write') && <button className="primary" onClick={() => setOpen(!open)}>+ Andika ikibazo</button>}>
    {open && <form className="card form" onSubmit={create}><Field label="Umuturage *"><select value={f.resident} onChange={e => setF({ ...f, resident: e.target.value })}><option value="">Hitamo…</option>{people.map(p => <option key={p.id} value={p.id}>{p.name} · {unit(p.villageId).name}</option>)}</select></Field>
      <Field label="Ikibazo *"><input value={f.text} onChange={e => setF({ ...f, text: e.target.value })} /></Field><div className="row full"><button className="primary">Bika</button><button type="button" onClick={() => setOpen(false)}>Hagarika</button></div></form>}
    <div className="toolbar t4"><input value={q} onChange={e => setQ(e.target.value)} placeholder="Shakisha ikibazo cyangwa umuturage" /><select value={st} onChange={e => setSt(e.target.value)}><option value="">Imiterere</option>{['OPEN', 'ESCALATED_TO_CELL', 'ESCALATED_TO_SECTOR', 'RESOLVED'].map(s => <option key={s} value={s}>{({ OPEN: 'Gifunguye', ESCALATED_TO_CELL: 'Ku Kagari', ESCALATED_TO_SECTOR: 'Ku Murenge', RESOLVED: 'Cyakemuwe' })[s]}</option>)}</select><span /><button onClick={() => { setQ(''); setSt('') }}>Siba</button></div>
    <div className="grid side"><Card><Table sel={sel} onRow={x => setSel(x.id)} rows={rows} cols={[['Umuturage', x => <b>{x.resident}</b>], ['Umudugudu', x => unit(x.villageId).name], ['Itariki', x => x.date], ['Urwego', x => ({ OPEN: 'Umudugudu', ESCALATED_TO_CELL: 'Akagari', ESCALATED_TO_SECTOR: 'Umurenge', RESOLVED: '—' })[x.status]], ['Imiterere', x => <Pill s={x.status} />]]} /></Card>
      <Card title={c ? 'Ikibazo #' + c.id.slice(1).toUpperCase() : 'Ikibazo #—'}>{!c ? <p className="empty">Hitamo ikibazo urebe amateka yacyo.</p> : (<><p>{c.text}</p>
        <div className="steps" style={{ margin: '.6rem 0' }}>{['Umudugudu', 'Akagari', 'Umurenge'].map((l, i) => <span key={l} className={c.events.length > i ? 'on' : ''}>{l}</span>)}</div>
        <h3 style={{ margin: '.6rem 0' }}>Amateka</h3><div className="list">{c.events.map((e, i) => <div key={i}><span>{e[0]}</span><Pill s="SUBMITTED">{e[1]}</Pill></div>)}</div>
        {c.status !== 'RESOLVED' && mine && can('case.resolve') && <div className="row" style={{ marginTop: '.8rem' }}>{NEXT[c.status] && <button onClick={esc}>Ohereza hejuru</button>}{user.role !== 'VILLAGE' && <button className="primary" onClick={res}>Cyakemuwe</button>}</div>}
        {c.status !== 'RESOLVED' && !mine && <p className="muted" style={{ marginTop: '.8rem' }}>Ubu kiri ku rwego rwa: {({ OPEN: 'Umudugudu', ESCALATED_TO_CELL: 'Akagari', ESCALATED_TO_SECTOR: 'Umurenge' })[c.status]}.</p>}</>)}</Card></div></Page>)
}

export function Reports() {
  const { user, db, scope, unit, full, log, say } = useApp()
  const [type, setType] = useState('residents'), [cf, setCf] = useState(''), [vf, setVf] = useState('')
  const f = l => l.filter(r => (!cf || r.cellId === cf) && (!vf || r.villageId === vf))
  const res = f(scope(db.residents)), inc = f(scope(db.incoming)).filter(i => i.status === 'VERIFIED'), docs = f(scope(db.documents)), cs = f(scope(db.cases)), mv = f(scope(db.moves))
  const cells = db.units.filter(u => u.type === 'CELL' && scope([{ cellId: u.id, villageId: '' }]).length || (u.type === 'CELL' && user.role !== 'VILLAGE' && user.role !== 'CELL')), vills = db.units.filter(u => u.type === 'VILLAGE' && (!cf || u.parentId === cf) && scope([{ villageId: u.id, cellId: u.parentId }]).length)
  const months = ['07', '08', '09', '10', '11', '12'], MN = { '07': 'Nyak', '08': 'Kam', '09': 'Nze', '10': 'Ukw', '11': 'Ugu', '12': 'Uku' }
  const line = months.map(m => [MN[m], mv.filter(x => x.date.slice(5, 7) === m).length])
  const bars = [['Gitegereje', 'SUBMITTED'], ['Cyagenzuwe', 'CELL_VERIFIED'], ['Cyatanzwe', 'ISSUED'], ['Cyanzwe', 'REJECTED']].map(([l, s]) => [l, docs.filter(d => d.status === s).length])
  const csv = () => {
    const T = { residents: [['Amazina', 'Telefoni', 'Akagari', 'Umudugudu'], res.map(r => [r.name, r.phone, unit(r.cellId).name, unit(r.villageId).name])], incoming: [['Amazina', 'Umudugudu', 'Itariki'], inc.map(i => [i.name, unit(i.villageId).name, i.date])], documents: [['Nimero', 'Ubwoko', 'Umuturage', 'Imiterere'], docs.map(d => [d.ref, d.type, d.resident, d.status])], cases: [['Umuturage', 'Ikibazo', 'Imiterere'], cs.map(c => [c.resident, c.text, c.status])] }[type]
    downloadCSV(`raporo-${type}.csv`, T[0], T[1]); log('EXPORT', 'Yakuyemo raporo ' + type); say('CSV yakuweho.')
  }
  return (<Page crumb={'Urwego rwawe · ' + unit(user.unitId).name} title="Raporo" sub={user.role === 'VILLAGE' ? 'Incamake ku ncuro (ntushobora kuyikuramo)' : 'Raporo ziyungurujwe n’urwego'} actions={full('report.export') && <><button onClick={csv}>Kuramo CSV</button><button className="primary" onClick={() => window.print()}>Kuramo PDF</button></>}>
    <div className="toolbar t4"><select value={type} onChange={e => setType(e.target.value)} aria-label="Ubwoko bwa raporo"><option value="residents">Abaturage</option><option value="incoming">Abinjiye</option><option value="documents">Ibyangombwa</option><option value="cases">Ibibazo</option></select>
      <select value={cf} onChange={e => { setCf(e.target.value); setVf('') }} disabled={user.role === 'CELL' || user.role === 'VILLAGE'}><option value="">Akagari kose</option>{db.units.filter(u => u.type === 'CELL').map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      <select value={vf} onChange={e => setVf(e.target.value)} disabled={user.role === 'VILLAGE'}><option value="">Umudugudu wose</option>{vills.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select><button onClick={() => { setCf(''); setVf('') }}>Siba</button></div>
    <div className="grid g4"><Stat l="Abaturage" v={res.length} /><Stat l="Abinjiye (bagenzuwe)" v={inc.length} /><Stat l="Ibyangombwa" v={docs.length} /><Stat l="Ibibazo" v={cs.length} /></div>
    <div className="grid g2" style={{ marginTop: '1rem' }}><Card title="Ibyimuka mu gihe"><LineChart data={line} /></Card><Card title="Ibyangombwa ku miterere"><BarChart data={bars} /></Card></div></Page>)
}
