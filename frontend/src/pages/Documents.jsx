import { useState } from 'react'
import { useApp, uid, TODAY } from '../lib/store.jsx'
import { Page, Field, Table } from '../components/ui.jsx'
import { Icon } from '../components/Icons.jsx'
import { LV, issuer, route, waitingAt, nextFor, stepOf } from '../lib/docflow.js'

export function Documents() {
  const { user, db, set, scope, unit, full, log, say } = useApp()
  const role = user.role
  const [tab, setTab] = useState('todo'), [q, setQ] = useState(''), [open, setOpen] = useState(false)
  const [f, setF] = useState({ resident: '', type: '' }), [err, setErr] = useState('')
  const [sel, setSel] = useState(null), [rej, setRej] = useState('')

  const docs = scope(db.documents)
  const people = scope(db.residents).filter(r => r.status === 'ACTIVE')
  const types = db.settings.docTypes.filter(t => t[1])
  const allowed = { VILLAGE: full('doc.request'), CELL: full('doc.verify'), SECTOR: full('doc.approve') }[role]
  const next = d => (allowed ? nextFor(d, role) : null)

  const lists = { todo: docs.filter(next), all: docs, done: docs.filter(d => d.status === 'ISSUED') }
  const rows = lists[tab].filter(d => (d.type + d.resident + d.ref).toLowerCase().includes(q.toLowerCase()))
  const tabs = [['todo', 'Gukora'], ['all', 'Byose'], ['done', 'Byatanzwe']]
  const cur = docs.find(d => d.id === sel)

  const move = (d, status, note = '') => {
    const label = status === 'ISSUED' ? 'Cyatanzwe' : status === 'CELL_VERIFIED' ? 'Cyagenzuwe' : 'Cyanzwe: ' + note
    set('documents', l => l.map(x => x.id === d.id ? { ...x, status, history: [...x.history, `${label} · ${LV[role]}`] } : x))
    log(status === 'REJECTED' ? 'REJECT' : 'APPROVE', `${label} ${d.ref}`, d)
    say(status === 'REJECTED' ? 'Ubusabe bwanzwe.' : 'Byakozwe.'); setRej('')
  }

  const create = e => {
    e.preventDefault()
    const r = people.find(p => p.id === f.resident), t = types.find(x => x[0] === f.type)
    if (!r || !t) return setErr('Hitamo umuturage n’icyangombwa.')
    const ref = 'UMC-' + String(db.documents.length + 1).padStart(4, '0')
    set('documents', l => [{ id: uid('d'), ref, type: t[0], issuer: t[2] || 'SECTOR', resident: r.name, villageId: r.villageId, cellId: r.cellId, date: TODAY, status: 'SUBMITTED', history: ['Cyasabwe · ' + LV.VILLAGE] }, ...l])
    log('CREATE', 'Ubusabe ' + ref, r); say('Ubusabe bwoherejwe: ' + ref)
    setOpen(false); setErr(''); setF({ resident: '', type: '' }); setTab('all')
  }
  const chosen = types.find(t => t[0] === f.type)

  const where = d => {
    const r = route(d), c = stepOf(d)
    const label = d.status === 'ISSUED' ? 'Cyatanzwe' : d.status === 'REJECTED' ? 'Cyanzwe' : LV[waitingAt(d)]
    return (
      <span className="where">
        <span className="dc-steps" aria-hidden="true">{r.map((l, i) => <i key={l} title={LV[l]} className={d.status === 'REJECTED' ? 'x' : i < c ? 'done' : i === c ? 'now' : ''} />)}</span>
        <span className={d.status === 'REJECTED' ? 'bad' : next(d) ? 'me' : ''}>{label}</span>
      </span>
    )
  }
  const acts = d => {
    const a = next(d), stop = fn => e => { e.stopPropagation(); fn() }
    return (
      <span className="acts">
        {a && <button className="ic ok" title={a === 'ISSUED' ? 'Tanga' : 'Genzura'} aria-label={a === 'ISSUED' ? 'Tanga' : 'Genzura'} onClick={stop(() => move(d, a))}><Icon n="check" size={15} /></button>}
        {a && <button className="ic" title="Anga" aria-label="Anga" onClick={stop(() => { setSel(d.id); setRej(' ') })}><Icon n="x" size={15} /></button>}
        {d.status === 'ISSUED' && <button className="ic" title="Capa" aria-label="Capa" onClick={stop(() => window.print())}><Icon n="print" size={15} /></button>}
      </span>
    )
  }

  return (
    <Page title="Ibyangombwa" sub="Ubusabe, kugenzura no gutanga" actions={full('doc.request') && (
      <button className="primary ibtn" onClick={() => setOpen(!open)}><Icon n="plus" size={16} /> Ubusabe bushya</button>)}>
      {open && (
        <form className="cd dc-new" onSubmit={create}>
          <Field label="Umuturage"><select value={f.resident} onChange={e => setF({ ...f, resident: e.target.value })}>
            <option value="">Hitamo…</option>{people.map(p => <option key={p.id} value={p.id}>{p.name} · {unit(p.villageId).name}</option>)}</select></Field>
          <Field label="Icyangombwa"><select value={f.type} onChange={e => setF({ ...f, type: e.target.value })}>
            <option value="">Hitamo…</option>{types.map(t => <option key={t[0]}>{t[0]}</option>)}</select></Field>
          {chosen && <p className="hint">Gitangwa n’{LV[chosen[2] || 'SECTOR']}</p>}
          {err && <p className="err">{err}</p>}
          <div className="row"><button className="primary">Ohereza</button><button type="button" onClick={() => setOpen(false)}>Hagarika</button></div>
        </form>
      )}

      <div className="bar">
        <div className="seg" role="tablist">
          {tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}<span>{lists[k].length}</span></button>)}
        </div>
        <input className="bar-q" value={q} onChange={e => setQ(e.target.value)} placeholder="Shakisha" aria-label="Shakisha" />
      </div>

      <section className="cd flush">
        <Table sel={sel} onRow={d => { setSel(d.id); setRej('') }} rows={rows} empty={tab === 'todo' ? 'Nta cyo gukora.' : 'Nta busabe.'} cols={[
          ['Icyangombwa', d => <><b>{d.type}</b> <span className="muted">{d.ref}</span></>],
          ['Umuturage', d => d.resident],
          ['Umudugudu', d => unit(d.villageId).name],
          ['Itariki', d => d.date],
          ['Aho kiri', where],
          ['Ibikorwa', acts],
        ]} />
      </section>

      {cur && (
        <section className="cd detail">
          <header className="cd-h"><h3>{cur.type} · {cur.ref}</h3><button className="mini" onClick={() => setSel(null)}>Funga</button></header>
          <p className="muted">Gitangwa n’{LV[issuer(cur)]}</p>
          <ol>{cur.history.map((h, i) => <li key={i}>{h}</li>)}</ol>
          {rej && next(cur) && (
            <div className="rej">
              <input autoFocus value={rej.trim() ? rej : ''} onChange={e => setRej(e.target.value || ' ')} placeholder="Impamvu yo kwanga" />
              <button className="primary" disabled={!rej.trim()} onClick={() => move(cur, 'REJECTED', rej.trim())}>Anga</button>
            </div>
          )}
        </section>
      )}
    </Page>
  )
}