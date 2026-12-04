import { useState } from 'react'
import { useApp } from '../lib/store.jsx'
import { post, postForm, openFile } from '../lib/api.js'
import { Page, Field, Table } from '../components/ui.jsx'
import { Icon } from '../components/Icons.jsx'
import { LV, LADDER, waitingAt, canAct, canForward, stepOf } from '../lib/docflow.js'

const fmt = e => (e.details?.[0] ? `${e.message}: ${e.details[0].message}` : e.message)
const KIND = { SUPPORT: 'Inyandiko ishyigikira', ISSUED: 'Icyangombwa cyatanzwe' }
const ACCEPT = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png'

export function Documents() {
  const { user, db, scope, unit, full, reload, say } = useApp()
  const role = user.role
  const [tab, setTab] = useState('todo'), [q, setQ] = useState(''), [open, setOpen] = useState(false)
  const [f, setF] = useState({ resident: '', type: '' }), [cf, setCf] = useState(null), [err, setErr] = useState('')
  const [sel, setSel] = useState(null), [note, setNote] = useState(''), [df, setDf] = useState(null), [k, setK] = useState(0)
  const [busy, setBusy] = useState(false)

  const docs = scope(db.documents)
  const people = scope(db.residents).filter(r => r.status === 'ACTIVE')
  const types = db.settings.docTypes.filter(t => t[1])
  const process = full('doc.process')
  const mineNow = d => process && canAct(d, role)

  const lists = { todo: docs.filter(mineNow), all: docs, done: docs.filter(d => d.status === 'ISSUED') }
  const rows = lists[tab].filter(d => (d.type + d.resident + d.ref).toLowerCase().includes(q.toLowerCase()))
  const tabs = [['todo', 'Gukora'], ['all', 'Byose'], ['done', 'Byatanzwe']]
  const cur = docs.find(d => d.id === sel)

  const reset = () => { setNote(''); setDf(null); setK(n => n + 1) }
  const pickFile = (e, set) => {
    const file = e.target.files[0]
    if (file && file.size > 3 * 1024 * 1024) { say('Dosiye irenze 3 MB.', 'bad'); e.target.value = ''; return set(null) }
    set(file || null)
  }
  const run = async (fn, msg) => {
    setBusy(true)
    try { await fn(); await reload(); say(msg); reset() } catch (e) { say(fmt(e), 'bad') } finally { setBusy(false) }
  }
  const issue = d => run(() => { const b = new FormData(); if (note.trim()) b.append('note', note.trim()); if (df) b.append('file', df); return postForm(`/documents/${d.id}/issue`, b) }, 'Byakemutse.')
  const forward = d => run(() => post(`/documents/${d.id}/forward`, { note: note.trim() || undefined }), 'Byemejwe, byoherejwe hejuru.')
  const reject = d => run(() => post(`/documents/${d.id}/reject`, { note: note.trim() }), 'Ubusabe bwanzwe.')

  const create = async e => {
    e.preventDefault()
    const r = people.find(p => p.id === f.resident)
    if (!r || !f.type) return setErr('Hitamo umuturage n’icyangombwa.')
    setBusy(true); setErr('')
    try {
      const b = new FormData(); b.append('residentId', r.id); b.append('type', f.type); if (cf) b.append('file', cf)
      const res = await postForm('/documents', b)
      await reload(); say('Ubusabe bwoherejwe: ' + res.document.ref)
      setOpen(false); setF({ resident: '', type: '' }); setCf(null); setTab('all')
    } catch (e2) { setErr(fmt(e2)) } finally { setBusy(false) }
  }

  const where = d => {
    const c = stepOf(d)
    const label = d.status === 'ISSUED' ? 'Cyatanzwe' : d.status === 'REJECTED' ? 'Cyanzwe' : LV[waitingAt(d)]
    return (
      <span className="where">
        <span className="dc-steps" aria-hidden="true">{LADDER.map((l, i) => <i key={l} title={LV[l]} className={d.status === 'REJECTED' ? 'x' : d.status === 'ISSUED' ? (i <= c ? 'done' : '') : i < c ? 'done' : i === c ? 'now' : ''} />)}</span>
        <span className={d.status === 'REJECTED' ? 'bad' : mineNow(d) ? 'me' : ''}>{label}</span>
      </span>
    )
  }
  const acts = d => (
    <span className="acts">
      {mineNow(d) && <button className="mini" onClick={e => { e.stopPropagation(); setSel(d.id); reset() }}>Fungura</button>}
      {d.status === 'ISSUED' && <button className="ic" title="Capa" aria-label="Capa" onClick={e => { e.stopPropagation(); window.print() }}><Icon n="print" size={15} /></button>}
    </span>
  )

  return (
    <Page title="Ibyangombwa" sub="Kemura cyangwa ohereza hejuru" actions={full('doc.request') && (
      <button className="primary ibtn" onClick={() => setOpen(!open)}><Icon n="plus" size={16} /> Ubusabe bushya</button>)}>
      {open && (
        <form className="cd dc-new" onSubmit={create}>
          <Field label="Umuturage"><select value={f.resident} onChange={e => setF({ ...f, resident: e.target.value })}>
            <option value="">Hitamo…</option>{people.map(p => <option key={p.id} value={p.id}>{p.name} · {unit(p.villageId).name}</option>)}</select></Field>
          <Field label="Icyangombwa"><select value={f.type} onChange={e => setF({ ...f, type: e.target.value })}>
            <option value="">Hitamo…</option>{types.map(t => <option key={t[0]}>{t[0]}</option>)}</select></Field>
          <Field label="Inyandiko ishyigikira (si ngombwa)"><input type="file" accept={ACCEPT} onChange={e => pickFile(e, setCf)} /></Field>
          <p className="hint">PDF, JPG cyangwa PNG, itarenze 3 MB.</p>
          {err && <p className="err">{err}</p>}
          <div className="row"><button className="primary" disabled={busy}>{busy ? 'Biraje…' : 'Ohereza'}</button><button type="button" onClick={() => setOpen(false)}>Hagarika</button></div>
        </form>
      )}

      <div className="bar">
        <div className="seg" role="tablist">
          {tabs.map(([key, l]) => <button key={key} role="tab" aria-selected={tab === key} className={tab === key ? 'on' : ''} onClick={() => setTab(key)}>{l}<span>{lists[key].length}</span></button>)}
        </div>
        <input className="bar-q" value={q} onChange={e => setQ(e.target.value)} placeholder="Shakisha" aria-label="Shakisha" />
      </div>

      <section className="cd flush">
        <Table sel={sel} onRow={d => { setSel(d.id); reset() }} rows={rows} empty={tab === 'todo' ? 'Nta cyo gukora.' : 'Nta busabe.'} cols={[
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
          {cur.status === 'REJECTED' && cur.note && <p className="err">Impamvu: {cur.note}</p>}
          {cur.files.length > 0 && (
            <div className="row">{cur.files.map(a => (
              <button key={a.id} className="mini" onClick={() => openFile(`/documents/files/${a.id}`).catch(e => say(fmt(e), 'bad'))}>{KIND[a.kind] || 'Dosiye'}: {a.fileName}</button>
            ))}</div>
          )}
          <ol>{cur.history.map((h, i) => <li key={i}>{h}</li>)}</ol>
          {mineNow(cur) && (
            <div className="rej" key={k} style={{ flexWrap: 'wrap' }}>
              <input value={note} onChange={e => setNote(e.target.value)} placeholder="Icyo wongeraho (ngombwa iyo wanze)" />
              <label className="muted">Icyangombwa gitanzwe (si ngombwa) <input type="file" accept={ACCEPT} onChange={e => pickFile(e, setDf)} /></label>
              <div className="row">
                <button className="primary" disabled={busy} onClick={() => issue(cur)}>Kemura</button>
                {canForward(cur, role) && <button disabled={busy} onClick={() => forward(cur)}>Ohereza hejuru</button>}
                <button disabled={busy || note.trim().length < 3} onClick={() => reject(cur)}>Anga</button>
              </div>
            </div>
          )}
        </section>
      )}
    </Page>
  )
}