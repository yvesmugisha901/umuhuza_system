import { Link } from 'react-router-dom'
import { useApp, ROLE_LABEL, TODAY } from '../lib/store.jsx'
import { Page, Card, Stat, Pill, Table, BarChart } from '../components/ui.jsx'

export default function Dashboard() {
  const { user, db, scope, unit } = useApp()
  const res = scope(db.residents), inc = scope(db.incoming), docs = scope(db.documents), cs = scope(db.cases)
  const pendInc = inc.filter(i => i.status === 'SUBMITTED'), pendDoc = docs.filter(d => d.status === 'SUBMITTED'), toApprove = docs.filter(d => d.status === 'CELL_VERIFIED')
  const openCs = cs.filter(c => c.status !== 'RESOLVED'), verified = inc.filter(i => i.status === 'VERIFIED')
  const vills = db.units.filter(u => u.type === 'VILLAGE' && (user.role === 'CELL' ? u.parentId === user.unitId : user.role === 'VILLAGE' ? u.id === user.unitId : true))
  const byVillage = vills.map(v => [v.name, db.residents.filter(r => r.villageId === v.id && r.status === 'ACTIVE').length])
  const title = 'Incamake · ' + (user.role === 'SUPER_ADMIN' ? 'Super Admin' : user.role === 'SECTOR' ? 'Umurenge' : user.role === 'CELL' ? 'Akagari ka ' + unit(user.unitId).name : 'Umudugudu wa ' + unit(user.unitId).name)
  const crumb = user.role === 'VILLAGE' ? `Gisozi › ${unit(unit(user.unitId).parentId).name} › ${unit(user.unitId).name}` : user.role === 'CELL' ? 'Gisozi › ' + unit(user.unitId).name : 'Sisitemu yose · Gisozi'

  if (user.role === 'VILLAGE') return (<Page crumb={crumb} title={title} sub="Ibikorwa byanjye">
    <div className="grid g5" style={{ marginBottom: '1rem' }}>{[['/abaturage/new', '+ Umuturage'], ['/abinjiye/new', '+ Uwinjiye'], ['/kwimuka', '+ Wimutse'], ['/ibyangombwa', '+ Ubusabe'], ['/ibibazo', '+ Ikibazo']].map(a => <Link key={a[0]} className="btn primary big" to={a[0]}>{a[1]}</Link>)}</div>
    <div className="grid g4"><Stat l="Abaturage banjye" v={res.length} /><Stat l="Abinjiye" v={inc.length} /><Stat l="Ubusabe bitegereje" v={pendDoc.length} /><Stat l="Ibibazo bifunguye" v={openCs.length} /></div>
    <div className="grid g2" style={{ marginTop: '1rem' }}>
      <Card title="Ibikorwa byanjye bya vuba"><div className="list">{db.audit.filter(a => a.villageId === user.unitId && a.action !== 'LOGIN').slice(0, 5).map(a => <div key={a.id}><span>{a.text}</span><span className="muted">{a.at.slice(5)}</span></div>)}{!db.audit.some(a => a.villageId === user.unitId && a.action !== 'LOGIN') && <p className="empty">Nta bikorwa biraba.</p>}</div></Card>
      <Card title="Byoherejwe ku Kagari"><div className="list">{[...inc.slice(0, 3).map(i => ['Uwinjiye · ' + i.name, i.status]), ...docs.slice(0, 3).map(d => ['Ubusabe · ' + d.ref, d.status])].map((r, i) => <div key={i}><span>{r[0]}</span><Pill s={r[1]} /></div>)}</div></Card></div></Page>)

  if (user.role === 'CELL') return (<Page crumb={crumb} title={title} sub={`Imidugudu ${vills.length} y’akagari`} actions={<Link className="btn" to="/raporo">Raporo y’Akagari</Link>}>
    <div className="grid g4"><Stat l="Abaturage" v={res.length} /><Stat l="Abinjiye bagenzurwa" v={pendInc.length} /><Stat l="Ubusabe bugenzurwa" v={pendDoc.length} /><Stat l="Ibibazo bifunguye" v={openCs.length} /></div>
    <div className="grid g3" style={{ marginTop: '1rem' }}><Card title={`Abaturage ku mudugudu (${vills.length})`}><BarChart data={byVillage} /></Card>
      <Card title="Ibyo kugenzura"><div className="list">{pendInc.map(i => <div key={i.id}><span>Uwinjiye · {unit(i.villageId).name}</span><Link className="btn mini" to="/abinjiye">Genzura</Link></div>)}{pendDoc.map(d => <div key={d.id}><span>Ubusabe · {unit(d.villageId).name}</span><Link className="btn mini" to="/ibyangombwa">Genzura</Link></div>)}{openCs.filter(c => c.status === 'ESCALATED_TO_CELL').map(c => <div key={c.id}><span>Ikibazo · {unit(c.villageId).name}</span><Link className="btn mini" to="/ibibazo">Kemura</Link></div>)}</div></Card></div>
    <Card><Table size={6} rows={vills} cols={[['Umudugudu', v => v.name], ['Abaturage', v => byVillage.find(b => b[0] === v.name)[1]], ['Ibitegereje', v => pendInc.filter(i => i.villageId === v.id).length + pendDoc.filter(d => d.villageId === v.id).length], ['Umuyobozi', v => db.users.find(u => u.unitId === v.id)?.name || '—'], ['Imiterere', v => <Pill s={db.users.some(u => u.unitId === v.id) ? 'ACTIVE' : 'SUBMITTED'}>{db.users.some(u => u.unitId === v.id) ? 'Akora' : 'Nta mukoresha'}</Pill>]]} /></Card></Page>)

  if (user.role === 'SECTOR') {
    const cellRows = db.units.filter(u => u.type === 'CELL')
    return (<Page crumb={crumb} title={title} sub="Imicungire y’Akagari 2 n’imidugudu 14" actions={<Link className="btn" to="/raporo">Raporo y’Umurenge</Link>}>
      <div className="grid g5"><Stat l="Abaturage" v={res.length} /><Stat l="Ibyimuka" v={db.moves.length} /><Stat l="Abinjiye (bagenzuwe)" v={verified.length} /><Stat l="Ibyangombwa bitegereje" v={toApprove.length} warn={toApprove.length > 0} /><Stat l="Ibibazo bitarakemuka" v={openCs.length} /></div>
      <div className="grid g3" style={{ marginTop: '1rem' }}><Card title="Abaturage ku mudugudu (14)"><BarChart data={byVillage} /></Card>
        <Card title="Bitegereje kwemezwa"><div className="list">{toApprove.map(d => <div key={d.id}><span>Icyangombwa · {unit(d.villageId).name}</span><Link className="btn mini" to="/ibyangombwa">Kwemeza</Link></div>)}{openCs.filter(c => c.status === 'ESCALATED_TO_SECTOR').map(c => <div key={c.id}><span>Ikibazo · {unit(c.villageId).name}</span><Link className="btn mini" to="/ibibazo">Gukemura</Link></div>)}{!toApprove.length && !openCs.some(c => c.status === 'ESCALATED_TO_SECTOR') && <p className="empty">Nta kitegereje.</p>}</div></Card></div>
      <Card><Table rows={cellRows} cols={[['Akagari', c => c.name], ['Abaturage', c => db.residents.filter(r => r.cellId === c.id).length], ['Abinjiye', c => db.incoming.filter(r => r.cellId === c.id && r.status === 'VERIFIED').length], ['Ibitegereje', c => db.documents.filter(r => r.cellId === c.id && r.status !== 'ISSUED' && r.status !== 'REJECTED').length], ['Umukozi', c => db.users.find(u => u.unitId === c.id)?.name || '—']]} /></Card></Page>)
  }
  const units = db.units.filter(u => u.type !== 'SECTOR'), empty = db.units.filter(u => u.type === 'VILLAGE' && !db.users.some(x => x.unitId === u.id))
  return (<Page crumb={crumb} title={title} sub="Ubuyobozi bw’ibikorwa byose" actions={<Link className="btn primary" to="/abakoresha/new">+ Umukoresha mushya</Link>}>
    <div className="grid g5"><Stat l="Abakoresha bakora" v={db.users.filter(u => u.status === 'ACTIVE').length} /><Stat l="Inzego (units)" v={db.units.length} /><Stat l="Ibikorwa uyu munsi" v={db.audit.filter(a => a.at.startsWith(TODAY)).length} /><Stat l="Backup iheruka" v={db.backups[0].at.slice(5, 10)} /><Stat l="Imenyesha ry’umutekano" v={0} /></div>
    <div className="grid g3" style={{ marginTop: '1rem' }}><Card title="Ibikorwa ku rwego"><BarChart data={['SUPER_ADMIN', 'SECTOR', 'CELL', 'VILLAGE'].map(r => [ROLE_LABEL[r], db.audit.filter(a => a.role === r).length])} /></Card>
      <Card title="Inzego zitagira umukoresha ⚠" right={<span className="pill wait">{empty.length}</span>}><div className="list">{empty.map(u => <div key={u.id}><span>Umudugudu wa {u.name}</span><Link className="btn mini" to="/abakoresha/new">Ongeraho</Link></div>)}{!empty.length && <p className="empty">Inzego zose zifite abakoresha.</p>}</div></Card></div>
    <Card><Table rows={units.filter(u => u.type === 'CELL')} cols={[['Urwego', u => 'Akagari ka ' + u.name], ['Abakoresha', u => db.users.filter(x => x.unitId === u.id || unit(x.unitId)?.parentId === u.id).length], ['Ibikorwa', u => db.audit.filter(a => a.cellId === u.id).length], ['Backup', () => db.backups[0].at.slice(0, 10)], ['Ibikorwa ', () => <span className="row"><Link className="btn mini" to="/inzego">Reba</Link><Link className="btn mini" to="/inzego">Hindura</Link></span>]]} /></Card></Page>)
}
