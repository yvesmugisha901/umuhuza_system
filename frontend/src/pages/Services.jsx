import { useState } from 'react'
import { useApp } from '../lib/store.jsx'
import { postForm, post, openFile } from '../lib/api.js'
import { Page, Field, Table, downloadCSV } from '../components/ui.jsx'
import { Icon } from '../components/Icons.jsx'

/* ======================= Ibibazo (cases) ======================= */
// A case sits with one level at a time: Isibo -> Umudugudu -> Akagari -> Umurenge.
// OPEN means "still with the level that wrote it" (c.origin).
const ORDER = ['ISIBO', 'VILLAGE', 'CELL', 'SECTOR']
const NAME = { ISIBO: 'Isibo', VILLAGE: 'Umudugudu', CELL: 'Akagari', SECTOR: 'Umurenge' }
const AT_STATUS = { ESCALATED_TO_VILLAGE: 'VILLAGE', ESCALATED_TO_CELL: 'CELL', ESCALATED_TO_SECTOR: 'SECTOR' }
const CATEGORIES = ['Amakimbirane', 'Umutekano', 'Ubuzima', 'Ubutaka', 'Ibindi']
const KIND = { SUPPORT: 'Inyandiko ishyigikira', RESOLVED: 'Inyandiko yo gukemura' }
const ACCEPT = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png'
const fmt = e => (e.details?.[0] ? `${e.message}: ${e.details[0].message}` : e.message)

// Which level currently holds the case (null when resolved).
export const caseLevel = c => c.status === 'RESOLVED' ? null : c.status === 'OPEN' ? (c.origin || 'VILLAGE') : AT_STATUS[c.status]

export function Cases() {
  const { user, db, scope, unit, full, can, reload, say } = useApp()
  const role = user.role
  const [tab, setTab] = useState('todo'), [q, setQ] = useState(''), [sel, setSel] = useState(null), [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(false), [f, setF] = useState({ resident: '', category: CATEGORIES[0], text: '' })
  const [cf, setCf] = useState(null), [note, setNote] = useState(''), [rf, setRf] = useState(null), [k, setK] = useState(0)

  const all = scope(db.cases), people = scope(db.residents).filter(r => r.status === 'ACTIVE')
  const mine = c => c.status !== 'RESOLVED' && caseLevel(c) === role && can('case.resolve')
  const lists = { todo: all.filter(mine), all, done: all.filter(c => c.status === 'RESOLVED') }
  const rows = lists[tab].filter(c => (c.resident + c.text + (c.category || '')).toLowerCase().includes(q.toLowerCase()))
  const tabs = [['todo', 'Gukora'], ['all', 'Byose'], ['done', 'Byakemuwe']]
  const cur = all.find(c => c.id === sel)

  const reset = () => { setNote(''); setRf(null); setK(n => n + 1) }
  const pickFile = (e, set) => {
    const file = e.target.files[0]
    if (file && file.size > 3 * 1024 * 1024) { say('Dosiye irenze 3 MB.', 'bad'); e.target.value = ''; return set(null) }
    set(file || null)
  }
  const run = async (fn, msg) => {
    setBusy(true)
    try { await fn(); await reload(); say(msg); reset() } catch (e) { say(fmt(e), 'bad') } finally { setBusy(false) }
  }
  const upOf = c => ORDER[ORDER.indexOf(caseLevel(c)) + 1]
  const escalate = c => run(() => post(`/cases/${c.id}/escalate`, { note: note.trim() || null }), 'Cyoherejwe ku ' + NAME[upOf(c)])
  const resolve = c => run(() => {
    const b = new FormData(); if (note.trim()) b.append('note', note.trim()); if (rf) b.append('file', rf)
    return postForm(`/cases/${c.id}/resolve`, b)
  }, 'Cyakemuwe')

  const create = async e => {
    e.preventDefault()
    if (!f.resident || !f.text.trim()) return say('Hitamo umuturage wandike ikibazo.', 'bad')
    setBusy(true)
    try {
      const b = new FormData()
      b.append('residentId', f.resident); b.append('category', f.category); b.append('text', f.text.trim()); if (cf) b.append('file', cf)
      await postForm('/cases', b)
      await reload(); say('Ikibazo cyabitswe.')
      setOpen(false); setF({ resident: '', category: CATEGORIES[0], text: '' }); setCf(null); setTab('all')
    } catch (e2) { say(fmt(e2), 'bad') } finally { setBusy(false) }
  }

  const where = c => {
    const lv = caseLevel(c), n = lv ? ORDER.indexOf(lv) : ORDER.length
    return (
      <span className="where">
        <span className="dc-steps" aria-hidden="true">{ORDER.map((l, i) => <i key={l} title={NAME[l]} className={i < n ? 'done' : i === n ? 'now' : ''} />)}</span>
        <span className={mine(c) ? 'me' : ''}>{lv ? NAME[lv] : 'Cyakemuwe'}</span>
      </span>
    )
  }
  const acts = c => mine(c) && (
    <span className="acts">
      <button className="mini" onClick={e => { e.stopPropagation(); setSel(c.id); reset() }}>Fungura</button>
    </span>
  )

  return (
    <Page title="Ibibazo" sub="Kemura cyangwa ohereza hejuru" actions={full('case.write') && (
      <button className="primary ibtn" onClick={() => setOpen(!open)}><Icon n="plus" size={16} /> Andika ikibazo</button>)}>
      {open && (
        <form className="cd dc-new" onSubmit={create}>
          <Field label="Umuturage"><select value={f.resident} onChange={e => setF({ ...f, resident: e.target.value })}>
            <option value="">Hitamo…</option>{people.map(p => <option key={p.id} value={p.id}>{p.name} · {unit(p.villageId).name}</option>)}</select></Field>
          <Field label="Icyiciro"><select value={f.category} onChange={e => setF({ ...f, category: e.target.value })}>
            {CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Ikibazo"><input value={f.text} onChange={e => setF({ ...f, text: e.target.value })} /></Field>
          <Field label="Inyandiko ishyigikira (si ngombwa)"><input type="file" accept={ACCEPT} onChange={e => pickFile(e, setCf)} /></Field>
          <p className="hint">PDF, JPG cyangwa PNG, itarenze 3 MB.</p>
          <div className="row"><button className="primary" disabled={busy}>{busy ? 'Biraje…' : 'Bika'}</button><button type="button" onClick={() => setOpen(false)}>Hagarika</button></div>
        </form>
      )}

      <div className="bar">
        <div className="seg" role="tablist">
          {tabs.map(([key, l]) => <button key={key} role="tab" aria-selected={tab === key} className={tab === key ? 'on' : ''} onClick={() => setTab(key)}>{l}<span>{lists[key].length}</span></button>)}
        </div>
        <input className="bar-q" value={q} onChange={e => setQ(e.target.value)} placeholder="Shakisha" aria-label="Shakisha" />
      </div>

      <section className="cd flush">
        <Table sel={sel} onRow={c => { setSel(c.id); reset() }} rows={rows} empty={tab === 'todo' ? 'Nta cyo gukora.' : 'Nta bibazo.'} cols={[
          ['Umuturage', c => <b>{c.resident}</b>],
          ['Icyiciro', c => c.category || '—'],
          ['Ikibazo', c => c.text],
          ['Umudugudu', c => unit(c.villageId).name],
          ['Isibo', c => c.isiboId ? unit(c.isiboId).name : '—'],
          ['Itariki', c => c.date],
          ['Aho kiri', where],
          ['Ibikorwa', acts],
        ]} />
      </section>

      {cur && (
        <section className="cd detail">
          <header className="cd-h"><h3>Amateka</h3><button className="mini" onClick={() => setSel(null)}>Funga</button></header>
          <p>{cur.text}</p>
          {(cur.files || []).length > 0 && (
            <div className="row">{cur.files.map(a => (
              <button key={a.id} className="mini" onClick={() => openFile(`/cases/files/${a.id}`).catch(e => say(fmt(e), 'bad'))}>{KIND[a.kind] || 'Dosiye'}: {a.fileName}</button>
            ))}</div>
          )}
          <ol>{cur.events.map((e, i) => <li key={i}>{e[0]} · {NAME[e[1]] || e[1]} · {e[2]}{e[3] ? ' · ' + e[3] : ''}</li>)}</ol>
          {mine(cur) && (
            <div className="rej" key={k} style={{ flexWrap: 'wrap' }}>
              <input value={note} onChange={e => setNote(e.target.value)} placeholder="Icyo wongeraho (si ngombwa)" />
              <label className="muted">Inyandiko yo gukemura (si ngombwa) <input type="file" accept={ACCEPT} onChange={e => pickFile(e, setRf)} /></label>
              <div className="row">
                <button className="primary" disabled={busy} onClick={() => resolve(cur)}>Kemura</button>
                {upOf(cur) && <button disabled={busy} onClick={() => escalate(cur)}>Ohereza hejuru</button>}
              </div>
            </div>
          )}
        </section>
      )}
    </Page>
  )
}

/* ======================= Raporo (reports) ======================= */
const ST = { SUBMITTED: 'Gitegereje', ISSUED: 'Cyatanzwe', REJECTED: 'Cyanzwe', VERIFIED: 'Cyagenzuwe', OPEN: 'Gifunguye', ESCALATED_TO_VILLAGE: 'Ku Mudugudu', ESCALATED_TO_CELL: 'Ku Kagari', ESCALATED_TO_SECTOR: 'Ku Murenge', RESOLVED: 'Cyakemuwe' }
const TYPES = [['residents', 'Abaturage'], ['incoming', 'Abinjiye'], ['documents', 'Ibyangombwa'], ['cases', 'Ibibazo']]

export function Reports() {
  const { user, db, scope, unit, full, log, say } = useApp()
  const [type, setType] = useState('residents'), [cf, setCf] = useState(''), [vf, setVf] = useState('')
  const flt = l => l.filter(r => (!cf || r.cellId === cf) && (!vf || r.villageId === vf))
  const res = flt(scope(db.residents)), inc = flt(scope(db.incoming)).filter(i => i.status === 'VERIFIED')
  const docs = flt(scope(db.documents)), cs = flt(scope(db.cases))
  const vills = db.units.filter(u => u.type === 'VILLAGE' && (!cf || u.parentId === cf) && scope([{ villageId: u.id, cellId: u.parentId }]).length)

  const sets = {
    residents: [['Amazina', 'Telefoni', 'Akagari', 'Umudugudu', 'Isibo'], res, r => [r.name, r.phone, unit(r.cellId).name, unit(r.villageId).name, r.isiboId ? unit(r.isiboId).name : '—']],
    incoming: [['Amazina', 'Umudugudu', 'Itariki'], inc, i => [i.name, unit(i.villageId).name, i.date]],
    documents: [['Nimero', 'Ubwoko', 'Umuturage', 'Imiterere'], docs, d => [d.ref, d.type, d.resident, ST[d.status] || d.status]],
    cases: [['Umuturage', 'Icyiciro', 'Ikibazo', 'Imiterere'], cs, c => [c.resident, c.category || '—', c.text, ST[c.status] || c.status]],
  }
  const [head, list, map] = sets[type]
  const data = list.map((x, i) => ({ id: x.id || i, v: map(x) }))
  const exportCSV = () => { downloadCSV(`raporo-${type}.csv`, head, data.map(d => d.v)); log('EXPORT', 'Yakuyemo raporo ' + type); say('CSV yakuweho.') }
  const fixedCell = user.role === 'CELL' || user.role === 'VILLAGE'

  return (
    <Page title="Raporo" actions={full('report.export') && (<>
      <button className="ibtn" onClick={exportCSV}><Icon n="download" size={18} /> CSV</button>
      <button className="ibtn primary" onClick={() => window.print()}><Icon n="print" size={18} /> PDF</button></>)}>
      <div className="bar">
        <div className="seg" role="tablist">
          {TYPES.map(([key, l]) => <button key={key} role="tab" aria-selected={type === key} className={type === key ? 'on' : ''} onClick={() => setType(key)}>{l}</button>)}
        </div>
        <div className="rp-filters">
          <select value={cf} onChange={e => { setCf(e.target.value); setVf('') }} disabled={fixedCell} aria-label="Akagari">
            <option value="">Akagari kose</option>{db.units.filter(u => u.type === 'CELL').map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <select value={vf} onChange={e => setVf(e.target.value)} disabled={user.role === 'VILLAGE'} aria-label="Umudugudu">
            <option value="">Umudugudu wose</option>{vills.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select>
        </div>
      </div>

      <div className="kpis rp-figs">
        {[['Abaturage', res.length], ['Abinjiye', inc.length], ['Ibyangombwa', docs.length], ['Ibibazo', cs.length]].map(f => (
          <div key={f[0]} className="cd kpi"><span className="kpi-l">{f[0]}</span><strong>{f[1]}</strong></div>))}
      </div>

      <section className="cd flush"><Table rows={data} cols={head.map((h, i) => [h, r => r.v[i]])} /></section>
    </Page>
  )
}