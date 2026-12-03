import { useState } from 'react'
import { useApp, uid, TODAY } from '../lib/store.jsx'
import { Page, Field, Table, downloadCSV } from '../components/ui.jsx'
import { Icon } from '../components/Icons.jsx'

/* ======================= Ibibazo (cases) ======================= */
// A case sits with one level at a time: Isibo -> Umudugudu -> Akagari -> Umurenge.
// OPEN means "still with the level that wrote it" (c.origin). Cases without origin belong to the village.
const ORDER = ['ISIBO', 'VILLAGE', 'CELL', 'SECTOR']
const NAME = { ISIBO: 'Isibo', VILLAGE: 'Umudugudu', CELL: 'Akagari', SECTOR: 'Umurenge' }
const AT_STATUS = { ESCALATED_TO_VILLAGE: 'VILLAGE', ESCALATED_TO_CELL: 'CELL', ESCALATED_TO_SECTOR: 'SECTOR' }
const UP = { ISIBO: 'ESCALATED_TO_VILLAGE', VILLAGE: 'ESCALATED_TO_CELL', CELL: 'ESCALATED_TO_SECTOR' }
const CATEGORIES = ['Amakimbirane', 'Umutekano', 'Ubuzima', 'Ubutaka', 'Ibindi']

// Which level currently holds the case (null when resolved).
export const caseLevel = c => c.status === 'RESOLVED' ? null : c.status === 'OPEN' ? (c.origin || 'VILLAGE') : AT_STATUS[c.status]

export function Cases() {
  const { user, db, set, scope, unit, full, can, log, say } = useApp()
  const role = user.role
  const [tab, setTab] = useState('todo'), [q, setQ] = useState(''), [sel, setSel] = useState(null)
  const [open, setOpen] = useState(false), [f, setF] = useState({ resident: '', category: CATEGORIES[0], text: '' })

  const all = scope(db.cases), people = scope(db.residents).filter(r => r.status === 'ACTIVE')
  const mine = c => c.status !== 'RESOLVED' && caseLevel(c) === role && can('case.resolve')
  const lists = { todo: all.filter(mine), all, done: all.filter(c => c.status === 'RESOLVED') }
  const rows = lists[tab].filter(c => (c.resident + c.text + (c.category || '')).toLowerCase().includes(q.toLowerCase()))
  const tabs = [['todo', 'Gukora'], ['all', 'Byose'], ['done', 'Byakemuwe']]
  const cur = all.find(c => c.id === sel)

  const upd = (c, fn, action, msg) => {
    set('cases', l => l.map(x => x.id === c.id ? fn(x) : x))
    log(action, msg + ' · ' + c.text, c); say(msg)
  }
  const escalate = c => {
    const from = caseLevel(c), to = ORDER[ORDER.indexOf(from) + 1]
    if (!to) return
    const note = window.prompt('Impamvu yo kohereza ku ' + NAME[to] + ' (si ngombwa):')
    if (note === null) return
    upd(c, x => ({ ...x, status: UP[from], events: [...x.events, ['Cyoherejwe', NAME[to], TODAY, note.trim()]] }), 'ESCALATE', 'Cyoherejwe ku ' + NAME[to])
  }
  const resolve = c => {
    const note = window.prompt('Uko cyakemuwe (si ngombwa):')
    if (note === null) return
    upd(c, x => ({ ...x, status: 'RESOLVED', events: [...x.events, ['Cyakemuwe', NAME[role], TODAY, note.trim()]] }), 'RESOLVE', 'Cyakemuwe')
  }

  const create = e => {
    e.preventDefault()
    const r = people.find(p => p.id === f.resident)
    if (!r || !f.text.trim()) return say('Hitamo umuturage wandike ikibazo.', 'bad')
    const origin = ORDER.includes(role) ? role : 'VILLAGE'
    const n = {
      id: uid('c'), resident: r.name, villageId: r.villageId, cellId: r.cellId,
      isiboId: r.isiboId || (role === 'ISIBO' ? user.unitId : null),
      origin, category: f.category, date: TODAY, status: 'OPEN', text: f.text.trim(),
      events: [['Cyandikwe', NAME[origin], TODAY, '']],
    }
    set('cases', l => [n, ...l]); log('CREATE', 'Ikibazo: ' + n.text, r); say('Ikibazo cyabitswe.')
    setOpen(false); setF({ resident: '', category: CATEGORIES[0], text: '' }); setTab('all'); setSel(n.id)
  }

  const where = c => {
    const lv = caseLevel(c), k = lv ? ORDER.indexOf(lv) : ORDER.length
    return (
      <span className="where">
        <span className="dc-steps" aria-hidden="true">{ORDER.map((l, i) => <i key={l} title={NAME[l]} className={i < k ? 'done' : i === k ? 'now' : ''} />)}</span>
        <span className={mine(c) ? 'me' : ''}>{lv ? NAME[lv] : 'Cyakemuwe'}</span>
      </span>
    )
  }
  const acts = c => {
    const stop = fn => e => { e.stopPropagation(); fn() }
    if (!mine(c)) return null
    return (
      <span className="acts">
        {UP[caseLevel(c)] && <button className="ic" title="Ohereza hejuru" aria-label="Ohereza hejuru" onClick={stop(() => escalate(c))}><Icon n="up" size={15} /></button>}
        <button className="ic ok" title="Cyakemuwe" aria-label="Cyakemuwe" onClick={stop(() => resolve(c))}><Icon n="check" size={15} /></button>
      </span>
    )
  }

  return (
    <Page title="Ibibazo" sub="Kwakira, kohereza no gukemura" actions={full('case.write') && (
      <button className="primary ibtn" onClick={() => setOpen(!open)}><Icon n="plus" size={16} /> Andika ikibazo</button>)}>
      {open && (
        <form className="cd dc-new" onSubmit={create}>
          <Field label="Umuturage"><select value={f.resident} onChange={e => setF({ ...f, resident: e.target.value })}>
            <option value="">Hitamo…</option>{people.map(p => <option key={p.id} value={p.id}>{p.name} · {unit(p.villageId).name}</option>)}</select></Field>
          <Field label="Icyiciro"><select value={f.category} onChange={e => setF({ ...f, category: e.target.value })}>
            {CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Ikibazo"><input value={f.text} onChange={e => setF({ ...f, text: e.target.value })} /></Field>
          <div className="row"><button className="primary">Bika</button><button type="button" onClick={() => setOpen(false)}>Hagarika</button></div>
        </form>
      )}

      <div className="bar">
        <div className="seg" role="tablist">
          {tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}<span>{lists[k].length}</span></button>)}
        </div>
        <input className="bar-q" value={q} onChange={e => setQ(e.target.value)} placeholder="Shakisha" aria-label="Shakisha" />
      </div>

      <section className="cd flush">
        <Table sel={sel} onRow={c => setSel(c.id)} rows={rows} empty={tab === 'todo' ? 'Nta cyo gukora.' : 'Nta bibazo.'} cols={[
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
          <ol>{cur.events.map((e, i) => <li key={i}>{e[0]} · {e[1]} · {e[2]}{e[3] ? ' · ' + e[3] : ''}</li>)}</ol>
        </section>
      )}
    </Page>
  )
}

/* ======================= Raporo (reports) ======================= */
const ST = { SUBMITTED: 'Gitegereje', CELL_VERIFIED: 'Cyagenzuwe', ISSUED: 'Cyatanzwe', REJECTED: 'Cyanzwe', VERIFIED: 'Cyagenzuwe', OPEN: 'Gifunguye', ESCALATED_TO_VILLAGE: 'Ku Mudugudu', ESCALATED_TO_CELL: 'Ku Kagari', ESCALATED_TO_SECTOR: 'Ku Murenge', RESOLVED: 'Cyakemuwe' }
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
          {TYPES.map(([k, l]) => <button key={k} role="tab" aria-selected={type === k} className={type === k ? 'on' : ''} onClick={() => setType(k)}>{l}</button>)}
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