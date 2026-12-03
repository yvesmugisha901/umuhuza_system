import { Component, useState } from 'react'
const RW = { SUBMITTED: 'Gitegereje', CELL_VERIFIED: 'Cyagenzuwe', ISSUED: 'Cyatanzwe', REJECTED: 'Cyanzwe', VERIFIED: 'Cyagenzuwe', OPEN: 'Gifunguye', ESCALATED_TO_VILLAGE: 'Ku Mudugudu', ESCALATED_TO_CELL: 'Ku Kagari', ESCALATED_TO_SECTOR: 'Ku Murenge', RESOLVED: 'Cyakemuwe', ACTIVE: 'Akora', SUSPENDED: 'Yahagaritswe', MOVED_OUT: 'Yimutse', OK: 'Byakozwe', IN: 'Yimukiye hano', OUT: 'Yimutse hano' }
const TONE = { VERIFIED: 'ok', ISSUED: 'ok', RESOLVED: 'ok', ACTIVE: 'ok', OK: 'ok', REJECTED: 'bad', SUSPENDED: 'bad', MOVED_OUT: 'bad', OUT: 'bad' }
export const Pill = ({ s, children }) => <span className={'pill ' + (TONE[s] || 'wait')}>{children || RW[s] || s}</span>
export const Page = ({ crumb, title, sub, actions, children }) => (
  <div className="page">{crumb && <div className="crumb">{crumb}</div>}
    <div className="head"><div><h2>{title}</h2>{sub && <p className="muted">{sub}</p>}</div><div className="row">{actions}</div></div>{children}</div>)
export const Card = ({ title, children, className = '', right }) => <section className={'card ' + className}>{(title || right) && <div className="ch"><h3>{title}</h3>{right}</div>}{children}</section>
export const Stat = ({ l, v, warn }) => <div className={'card stat' + (warn ? ' warnstat' : '')}><small>{l}</small><strong>{v}</strong></div>
export const Field = ({ label, children, full }) => <label className={'field' + (full ? ' full' : '')}><span>{label}</span>{children}</label>
export const Empty = ({ children }) => <p className="empty">{children}</p>
export function Table({ cols, rows, size = 8, onRow, sel, empty = 'Nta makuru ahari.' }) {
  const [p, setP] = useState(0); const pages = Math.max(1, Math.ceil(rows.length / size)); const pg = Math.min(p, pages - 1)
  const vis = rows.slice(pg * size, pg * size + size)
  return (<div><div className="scroll"><table><thead><tr>{cols.map(c => <th key={c[0]}>{c[0]}</th>)}</tr></thead>
    <tbody>{vis.map((r, i) => <tr key={r.id || i} className={(onRow ? 'click ' : '') + (sel && sel === r.id ? 'sel' : '')} onClick={() => onRow && onRow(r)}>{cols.map(c => <td key={c[0]}>{c[1](r)}</td>)}</tr>)}
      {!vis.length && <tr><td colSpan={cols.length}><Empty>{empty}</Empty></td></tr>}</tbody></table></div>
    <div className="pager"><span className="muted">Imirongo {rows.length ? pg * size + 1 : 0}–{Math.min(rows.length, pg * size + size)} kuri {rows.length}</span>
      <span><button className="mini" disabled={pg === 0} onClick={() => setP(pg - 1)}>‹ Ibanza</button> <button className="mini" disabled={pg >= pages - 1} onClick={() => setP(pg + 1)}>Ikurikira ›</button></span></div></div>)
}
export function Tabs({ tabs, value, onChange }) { return <div className="tabs">{tabs.map(([k, l]) => <button key={k} type="button" className={value === k ? 'on' : ''} onClick={() => onChange(k)}>{l}</button>)}</div> }
export function downloadCSV(name, head, rows) {
  const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"'
  const blob = new Blob(['\ufeff' + [head, ...rows].map(r => r.map(q).join(',')).join('\n')], { type: 'text/csv' })
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click()
}
export function LineChart({ data }) {
  const max = Math.max(1, ...data.map(d => d[1])), w = 380, h = 150, x = i => 20 + (i * (w - 40)) / Math.max(1, data.length - 1), y = v => h - 25 - (v / max) * (h - 45)
  return (<svg viewBox={`0 0 ${w} ${h}`} className="chart" role="img" aria-label="Ibyimuka mu gihe"><polyline fill="none" stroke="var(--navy)" strokeWidth="2.5" points={data.map((d, i) => `${x(i)},${y(d[1])}`).join(' ')} />
    {data.map((d, i) => <g key={i}><circle cx={x(i)} cy={y(d[1])} r="4" fill="var(--navy)" /><text x={x(i)} y={h - 6} textAnchor="middle" fontSize="10" fill="var(--mut)">{d[0]}</text><text x={x(i)} y={y(d[1]) - 9} textAnchor="middle" fontSize="10" fill="var(--ink)">{d[1]}</text></g>)}</svg>)
}
export function BarChart({ data }) {
  const max = Math.max(1, ...data.map(d => d[1]))
  return <div className="bars">{data.map(d => <div key={d[0]} className="barrow"><span>{d[0]}</span><i style={{ width: (d[1] / max) * 100 + '%' }} /><b>{d[1]}</b></div>)}</div>
}

// Catches a crash in any page and shows a message instead of a blank white screen.
export class ErrorBoundary extends Component {
  state = { error: null }
  static getDerivedStateFromError(error) { return { error } }
  componentDidCatch(error, info) { console.error('UI crash:', error, info?.componentStack) }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="page">
        <div className="card" style={{ maxWidth: 520, margin: '3rem auto', textAlign: 'center' }}>
          <h2>Habaye ikibazo</h2>
          <p className="muted">Iyi paji ntiyashoboye gufungura. Ongera ugerageze, nikomeza uvugane n’umuyobozi wa sisitemu.</p>
          <p className="err" style={{ wordBreak: 'break-word' }}>{String(this.state.error?.message || this.state.error)}</p>
          <div className="row" style={{ justifyContent: 'center' }}>
            <button className="primary" onClick={() => window.location.reload()}>Ongera ugerageze</button>
            <button onClick={() => { window.location.href = '/' }}>Subira ku ntangiriro</button>
          </div>
        </div>
      </div>
    )
  }
}