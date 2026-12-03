import { Link } from 'react-router-dom'
import { useApp, TODAY, ROLE_LABEL } from '../lib/store.jsx'
import { Page, Table } from '../components/ui.jsx'
import { Icon } from '../components/Icons.jsx'
import { LV, nextFor } from '../lib/docflow.js'
import { caseLevel } from './Services.jsx'

const Kpi = ({ icon, label, value, to, hint, hot }) => (
  <Link to={to} className={'cd kpi' + (hot ? ' hot' : '')}>
    <span className="kpi-i"><Icon n={icon} size={16} /></span>
    <span className="kpi-l">{label}</span>
    <strong>{value}</strong>
    {hint && <small>{hint}</small>}
  </Link>
)

// A status card: plain labelled rows, no colour coding.
const Status = ({ title, to, rows }) => (
  <section className="cd">
    <header className="cd-h"><h3>{title}</h3><Link to={to}>Reba byose</Link></header>
    <ul className="st">{rows.map(r => <li key={r[0]}><span>{r[0]}</span><b className={r[2] && r[1] ? 'neg' : ''}>{r[1]}</b></li>)}</ul>
  </section>
)

export default function Dashboard() {
  const { user, db, scope, unit } = useApp()
  const role = user.role
  const res = scope(db.residents).filter(r => r.status === 'ACTIVE')
  const inc = scope(db.incoming), docs = scope(db.documents), cs = scope(db.cases)
  const openCs = cs.filter(c => c.status !== 'RESOLVED')
  const openDocs = docs.filter(d => d.status !== 'ISSUED' && d.status !== 'REJECTED')
  const n = (l, s) => l.filter(x => x.status === s).length
  const atLevel = l => openCs.filter(c => caseLevel(c) === l).length
  const pendInc = inc.filter(i => i.status === 'SUBMITTED')

  // What waits for this person
  const todo = []
  if (role !== 'SUPER_ADMIN') {
    if (role === 'CELL') pendInc.forEach(i => todo.push({ key: i.id, text: i.name, sub: 'Uwinjiye · ' + unit(i.villageId).name, to: '/abinjiye' }))
    if (role !== 'ISIBO') docs.filter(d => nextFor(d, role)).forEach(d => todo.push({ key: d.id, text: d.type, sub: d.resident + ' · ' + unit(d.villageId).name, to: '/ibyangombwa' }))
    if (role === 'VILLAGE' || role === 'ISIBO') docs.filter(d => d.status === 'REJECTED').forEach(d => todo.push({ key: d.id, text: d.type + ' (cyanzwe)', sub: d.resident, to: '/ibyangombwa' }))
    openCs.filter(c => caseLevel(c) === role).forEach(c => todo.push({ key: c.id, text: c.text, sub: c.resident + ' · ' + unit(c.villageId).name, to: '/ibibazo' }))
  } else {
    db.units.filter(u => u.type === 'VILLAGE' && !db.users.some(x => x.unitId === u.id))
      .forEach(u => todo.push({ key: u.id, text: 'Umudugudu wa ' + u.name, sub: 'Nta mukoresha', to: '/abakoresha/new' }))
  }

  const kpis = role === 'SUPER_ADMIN' ? [
    ['user', 'Abakoresha bakora', db.users.filter(u => u.status === 'ACTIVE').length, '/abakoresha'],
    ['building', 'Inzego', db.units.length, '/inzego'],
    ['list', 'Ibikorwa uyu munsi', db.audit.filter(a => a.at.startsWith(TODAY)).length, '/audit'],
    ['shield', 'Nta mukoresha', todo.length, '/abakoresha', 'Inzego zitagira umuyobozi', todo.length > 0],
  ] : [
    ['users', 'Abaturage', res.length, '/abaturage'],
    ['check', 'Bigukeneye', todo.length, todo[0]?.to || '/ibyangombwa', 'Bitegereje wowe', todo.length > 0],
    ['doc', 'Ibyangombwa bifunguye', openDocs.length, '/ibyangombwa'],
    ['chat', 'Ibibazo bifunguye', openCs.length, '/ibibazo'],
  ]

  const resident = ['/abaturage/new', 'userplus', 'Umuturage'], incoming = ['/abinjiye/new', 'users', 'Uwinjiye'], moved = ['/kwimuka', 'move', 'Wimutse'],
    request = ['/ibyangombwa', 'doc', 'Ubusabe'], problem = ['/ibibazo', 'chat', 'Ikibazo']
  const quick = {
    VILLAGE: [resident, incoming, moved, request, problem],
    ISIBO: [resident, incoming, moved, request, problem],
    SUPER_ADMIN: [['/abakoresha/new', 'userplus', 'Umukoresha'], ['/uburenganzira', 'shield', 'Uburenganzira'], ['/igenamiterere', 'sliders', 'Igenamiterere'], ['/backup', 'backup', 'Backup']],
  }[role]

  const feed = db.audit.filter(a => a.action !== 'LOGIN' && (role === 'SUPER_ADMIN' || (role === 'VILLAGE' && a.villageId === user.unitId) || (role === 'ISIBO' && a.user === user.name))).slice(0, 5)

  // Overview table (kept as a table, same as the rest of the system)
  const pend = f => docs.filter(d => f(d) && d.status !== 'ISSUED' && d.status !== 'REJECTED').length
  const vills = db.units.filter(u => u.type === 'VILLAGE' && u.parentId === user.unitId)
  const isibos = db.units.filter(u => u.type === 'ISIBO' && u.parentId === user.unitId)
  const cells = db.units.filter(u => u.type === 'CELL')
  const overview = role === 'CELL' ? ['Imidugudu', <Table size={6} rows={vills} cols={[
    ['Umudugudu', v => <b>{v.name}</b>],
    ['Abaturage', v => db.residents.filter(r => r.villageId === v.id && r.status === 'ACTIVE').length],
    ['Ibitegereje', v => pendInc.filter(i => i.villageId === v.id).length + pend(d => d.villageId === v.id)],
    ['Umuyobozi', v => db.users.find(u => u.unitId === v.id)?.name || '—']]} />]
    : role === 'VILLAGE' ? ['Ibisibo', <Table size={8} rows={isibos} empty="Nta bisibo biraboneka." cols={[
      ['Isibo', s => <b>{s.name}</b>],
      ['Abaturage', s => db.residents.filter(r => r.isiboId === s.id && r.status === 'ACTIVE').length],
      ['Ibibazo bifunguye', s => db.cases.filter(c => c.isiboId === s.id && c.status !== 'RESOLVED').length],
      ['Umuyobozi', s => db.users.find(u => u.unitId === s.id)?.name || '—']]} />]
    : role === 'SECTOR' ? ['Uturere tw’Akagari', <Table rows={cells} cols={[
      ['Akagari', c => <b>{c.name}</b>],
      ['Abaturage', c => db.residents.filter(r => r.cellId === c.id).length],
      ['Abinjiye', c => db.incoming.filter(r => r.cellId === c.id && r.status === 'VERIFIED').length],
      ['Ibitegereje', c => pend(d => d.cellId === c.id)],
      ['Umukozi', c => db.users.find(u => u.unitId === c.id)?.name || '—']]} />]
    : role === 'SUPER_ADMIN' ? ['Inzego', <Table rows={cells} cols={[
      ['Akagari', c => <b>{c.name}</b>],
      ['Abakoresha', c => db.users.filter(x => x.unitId === c.id || unit(x.unitId)?.parentId === c.id).length],
      ['Ibikorwa', c => db.audit.filter(a => a.cellId === c.id).length]]} />] : null

  // Page title: for an isibo leader "Umudugudu · Isibo 1" (isibo names repeat in every village)
  const parentName = role === 'ISIBO' ? unit(unit(user.unitId).parentId).name : ''
  const title = role === 'SUPER_ADMIN' ? 'Sisitemu'
    : role === 'ISIBO' && parentName !== '—' ? `${parentName} · ${user.unitName}`
    : user.unitName || unit(user.unitId).name

  return (
    <Page title={title} sub={role === 'SUPER_ADMIN' ? 'Gukurikirana no kugenzura' : LV[role] || ROLE_LABEL[role]}>
      <div className="dx">
        <div className="kpis">{kpis.map(k => <Kpi key={k[1]} icon={k[0]} label={k[1]} value={k[2]} to={k[3]} hint={k[4]} hot={k[5]} />)}</div>

        {quick && (
          <section className="cd qa" aria-label="Ibikorwa byihuse">
            <h3>Ibikorwa byihuse</h3>
            <div>{quick.map(a => <Link key={a[0]} to={a[0]}><Icon n={a[1]} size={15} />{a[2]}</Link>)}</div>
          </section>
        )}

        <div className="dx-cols">
          <section className="cd">
            <header className="cd-h"><h3>Gukora</h3>{todo.length > 0 && <span className="badge">{todo.length}</span>}</header>
            {todo.length ? (
              <ul className="todo">
                {todo.slice(0, 5).map(t => (
                  <li key={t.key}><Link to={t.to}><span><b>{t.text}</b><small>{t.sub}</small></span><Icon n="chev" size={16} /></Link></li>))}
                {todo.length > 5 && <li className="more">+{todo.length - 5} ibindi</li>}
              </ul>
            ) : <p className="clear"><Icon n="check" size={16} /> Nta kintu gitegereje</p>}
          </section>

          <div className="dx-side">
            <Status title="Ibyangombwa" to="/ibyangombwa" rows={[['Gitegereje', n(docs, 'SUBMITTED')], ['Cyagenzuwe', n(docs, 'CELL_VERIFIED')], ['Cyatanzwe', n(docs, 'ISSUED')], ['Cyanzwe', n(docs, 'REJECTED'), 1]]} />
            <Status title="Ibibazo" to="/ibibazo" rows={[['Ku Isibo', atLevel('ISIBO')], ['Ku Mudugudu', atLevel('VILLAGE')], ['Ku Kagari', atLevel('CELL')], ['Ku Murenge', atLevel('SECTOR')], ['Byakemuwe', n(cs, 'RESOLVED')]]} />
          </div>
        </div>

        {overview && <section className="cd"><header className="cd-h"><h3>{overview[0]}</h3></header>{overview[1]}</section>}

        {feed.length > 0 && (
          <section className="cd">
            <header className="cd-h"><h3>Bya vuba</h3>{role === 'SUPER_ADMIN' && <Link to="/audit">Byose</Link>}</header>
            <ul className="feed">{feed.map(a => <li key={a.id}><span>{a.text}</span><time>{a.at.slice(5)}</time></li>)}</ul>
          </section>
        )}
      </div>
    </Page>
  )
}