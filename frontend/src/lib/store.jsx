import { createContext, useContext, useState, useCallback } from 'react'
export const ROLES = ['SUPER_ADMIN', 'SECTOR', 'CELL', 'VILLAGE']
export const ROLE_LABEL = { SUPER_ADMIN: 'Super Admin', SECTOR: 'Umurenge', CELL: 'Akagari', VILLAGE: 'Umudugudu' }
export const TODAY = '2026-12-02'
export const uid = p => p + Math.random().toString(36).slice(2, 8)
export const DEMO_PASSWORD = 'umc12345'

// 0 none · 1 view/limited · 2 full in own scope  (columns: Super Admin, Umurenge, Akagari, Umudugudu)
export const USE = [
  ['resident.write', 'Kwandika / guhindura umuturage', [2, 1, 1, 2]],
  ['resident.delete', 'Gusiba umuturage (bisaba kwemezwa)', [2, 2, 0, 0]],
  ['id.view', 'Kureba indangamuntu yuzuye', [2, 0, 1, 2]],
  ['move.write', 'Kwandika kwimuka n’abinjiye', [2, 1, 1, 2]],
  ['incoming.verify', 'Kugenzura abinjiye', [2, 1, 2, 0]],
  ['doc.request', 'Gutanga ubusabe bw’icyangombwa', [2, 1, 1, 2]],
  ['doc.verify', 'Kugenzura ubusabe (Akagari)', [2, 1, 2, 0]],
  ['doc.approve', 'Kwemeza no gutanga icyangombwa', [2, 2, 0, 0]],
  ['case.write', 'Kwandika ikibazo', [2, 2, 2, 2]],
  ['case.resolve', 'Kohereza / gukemura ikibazo', [2, 2, 2, 1]],
  ['report.view', 'Kureba raporo (mu rwego rwe)', [2, 2, 2, 1]],
  ['report.export', 'Kuramo CSV / PDF', [2, 2, 2, 0]],
  ['backup', 'Backup & restore', [2, 1, 0, 0]],
  ['users', 'Gucunga abakoresha', [2, 1, 0, 0]],
  ['units', 'Gucunga inzego (units)', [2, 0, 0, 0]],
  ['roles', 'Uburenganzira n’inshingano', [2, 0, 0, 0]],
  ['settings', 'Igenamiterere rya sisitemu', [2, 0, 0, 0]],
  ['audit', 'Kureba audit log', [2, 1, 0, 0]],
]

const CELLS = {
  ruhango: ['Murambi', 'Kumukenke', 'Kanyinya', 'Rukeri', 'Umurava', 'Ntora'],
  musezero: ['Amarembo', 'Amajyambere', 'Kagara', 'Rwinyana', 'Byimana', 'Gasave', 'Gasharu', 'Nyakariba'],
}
const cap = s => s[0].toUpperCase() + s.slice(1)
function seed() {
  const units = [{ id: 'gisozi', type: 'SECTOR', name: 'Gisozi' }]
  Object.entries(CELLS).forEach(([c, vs]) => {
    units.push({ id: c, type: 'CELL', name: cap(c), parentId: 'gisozi' })
    vs.forEach(v => units.push({ id: v.toLowerCase(), type: 'VILLAGE', name: v, parentId: c }))
  })
  const mkU = (id, name, phone, role, unitId) => ({ id, name, phone, email: '', role, unitId, status: 'ACTIVE', password: DEMO_PASSWORD })
  const users = [
    mkU('u1', 'Super Admin', '0788000001', 'SUPER_ADMIN', 'gisozi'), mkU('u2', 'Sector Officer', '0788000002', 'SECTOR', 'gisozi'),
    mkU('u3', 'Cell Officer', '0788000003', 'CELL', 'ruhango'), mkU('u4', 'Village Leader', '0788000004', 'VILLAGE', 'murambi'),
    mkU('u5', 'Cell Officer Musezero', '0788000005', 'CELL', 'musezero'),
  ]
  units.filter(u => u.type === 'VILLAGE' && !['murambi', 'ntora', 'gasharu'].includes(u.id)).forEach((v, i) =>
    users.push(mkU('uv' + i, 'Umuyobozi w’i ' + v.name, '07881' + String(10000 + i * 137).slice(0, 5), 'VILLAGE', v.id)))
  const vill = units.filter(u => u.type === 'VILLAGE'), cellOf = v => units.find(u => u.id === v).parentId
  const names = ['Uwase Aline', 'Mugabo Jean', 'Ingabire Diane', 'Habimana Eric', 'Mukamana Claire', 'Niyonzima Paul', 'Uwimana Grace', 'Nsabimana Joseph', 'Mutesi Sandrine', 'Kalisa Patrick', 'Umutesi Joyce', 'Ndayisaba Samuel', 'Iradukunda Chantal', 'Nshuti Daniel', 'Murekatete Yvonne', 'Hakizimana Théo', 'Uwizeye Béatrice', 'Bizimungu Albert', 'Mukeshimana Odette', 'Twagirayezu Fidèle', 'Nyirahabimana Marie', 'Gatera Innocent', 'Uwamahoro Chance', 'Rugamba Vincent']
  const residents = names.map((n, i) => { const v = vill[i % 5 === 0 ? 0 : i % vill.length].id; return { id: 'r' + i, name: n, nid: '1' + String(199000000000000 + i * 7919311).slice(0, 15), phone: '07880' + String(10000 + i * 331).slice(0, 5), dob: `19${70 + (i % 30)}-0${1 + (i % 9)}-1${i % 9}`, sex: i % 2 ? 'F' : 'M', marital: ['Yashyingiwe', 'Ingaragu', 'Yapfushije'][i % 3], household: 'Urugo rwa ' + n.split(' ')[0], villageId: v, cellId: cellOf(v), status: 'ACTIVE', deleteRequested: false } })
  const mv = (i, name, type, v, date, place) => ({ id: 'm' + i, name, type, villageId: v, cellId: cellOf(v), date, place })
  const moves = [mv(1, 'Uwera Chantal', 'IN', 'murambi', '2026-11-15', 'Nyarugenge'), mv(2, 'Kamali Ivan', 'OUT', 'murambi', '2026-10-21', 'Huye'), mv(3, 'Mbabazi Ruth', 'IN', 'kagara', '2026-09-09', 'Musanze'), mv(4, 'Tuyisenge Eric', 'IN', 'rukeri', '2026-08-30', 'Rubavu'), mv(5, 'Nkusi Alain', 'OUT', 'gasave', '2026-11-02', 'Kigali'), mv(6, 'Umuhoza Lea', 'IN', 'umurava', '2026-07-12', 'Rwamagana')]
  const inc = (i, name, v, date, status, from) => ({ id: 'i' + i, name, phone: '0788' + (200000 + i * 911), villageId: v, cellId: cellOf(v), date, from, reason: ['Akazi', 'Gushaka aho kuba'][i % 2], status })
  const incoming = [inc(1, 'Kamanzi Olivier', 'murambi', '2026-11-28', 'SUBMITTED', 'Nyagatare'), inc(2, 'Umutoni Rose', 'rukeri', '2026-11-30', 'SUBMITTED', 'Huye'), inc(3, 'Bizimana Emmanuel', 'kagara', '2026-11-20', 'VERIFIED', 'Musanze'), inc(4, 'Ishimwe Carine', 'kumukenke', '2026-11-18', 'VERIFIED', 'Kayonza'), inc(5, 'Rwigema Paul', 'amarembo', '2026-11-25', 'SUBMITTED', 'Rubavu'), inc(6, 'Mukarugwiza Anne', 'murambi', '2026-11-10', 'REJECTED', 'Karongi')]
  const doc = (i, type, who, v, date, status, history) => ({ id: 'd' + i, ref: 'UMC-' + String(i).padStart(4, '0'), type, resident: who, villageId: v, cellId: cellOf(v), date, status, history })
  const documents = [doc(1, 'Icyemezo cy’aho utuye', 'Uwase Aline', 'murambi', '2026-12-01', 'SUBMITTED', ['Cyatanzwe n’Umudugudu']), doc(2, 'Icyemezo cy’ubukwe', 'Nsabimana Joseph', 'kagara', '2026-11-29', 'CELL_VERIFIED', ['Cyatanzwe n’Umudugudu', 'Cyagenzuwe n’Akagari']), doc(3, 'Icyemezo cy’aho utuye', 'Mugabo Jean', 'murambi', '2026-11-20', 'ISSUED', ['Cyatanzwe n’Umudugudu', 'Cyagenzuwe n’Akagari', 'Cyatanzwe n’Umurenge']), doc(4, 'Icyemezo cy’aho utuye', 'Mutesi Sandrine', 'gasave', '2026-11-18', 'REJECTED', ['Cyatanzwe n’Umudugudu', 'Cyanzwe: ibyangombwa bituzuye']), doc(5, 'Icyemezo cy’ubukwe', 'Habimana Eric', 'kumukenke', '2026-11-30', 'SUBMITTED', ['Cyatanzwe n’Umudugudu'])]
  const cs = (i, who, v, date, status, text, level) => ({ id: 'c' + i, resident: who, villageId: v, cellId: cellOf(v), date, status, text, events: [['Cyandikwe', 'Umudugudu', date]].concat(level >= 1 ? [['Cyoherejwe', 'Akagari', date]] : []).concat(level >= 2 ? [['Cyoherejwe', 'Umurenge', date]] : []) })
  const cases = [cs(1, 'Ingabire Diane', 'murambi', '2026-11-25', 'OPEN', 'Amakimbirane y’imbibi z’umurima', 0), cs(2, 'Niyonzima Paul', 'kanyinya', '2026-11-22', 'ESCALATED_TO_CELL', 'Ikibazo cy’amazi', 1), cs(3, 'Gatera Innocent', 'ntora', '2026-11-12', 'ESCALATED_TO_SECTOR', 'Ubutaka bwagurishijwe kabiri', 2), cs(4, 'Kalisa Patrick', 'rwinyana', '2026-10-30', 'RESOLVED', 'Urusaku rwo mu rugo', 2)]
  const perm = {}; USE.forEach(([k, , v]) => (perm[k] = [...v]))
  return {
    units, users, residents, moves, incoming, documents, cases, perm,
    backups: [['2026-12-02 02:00', '14.2 MB', 'Gahunda', 'OK'], ['2026-12-01 02:00', '14.1 MB', 'Gahunda', 'OK'], ['2026-11-30 02:00', '14.0 MB', 'Gahunda', 'OK'], ['2026-11-29 15:12', '13.9 MB', 'Super Admin', 'OK'], ['2026-11-29 02:00', '13.9 MB', 'Gahunda', 'OK']].map((b, i) => ({ id: 'b' + i, at: b[0], size: b[1], by: b[2], status: b[3] })),
    audit: [['2026-12-02 08:41', 'Village Leader', 'VILLAGE', 'LOGIN', 'murambi', 'Yinjiye muri sisitemu'], ['2026-12-02 08:50', 'Village Leader', 'VILLAGE', 'CREATE', 'murambi', 'Ubusabe UMC-0001'], ['2026-12-01 16:20', 'Cell Officer', 'CELL', 'VERIFY', 'ruhango', 'Icyemezo cyagenzuwe UMC-0002']].map((a, i) => ({ id: 'a' + i, at: a[0], user: a[1], role: a[2], action: a[3], unit: a[4], text: a[5], villageId: a[4], cellId: cellOf(a[4]) })),
    settings: { docTypes: [['Icyemezo cy’aho utuye', true], ['Icyemezo cy’ubukwe', true]], reasons: [['Akazi', true], ['Gushaka aho kuba', true], ['Ishuri', true]], lang: 'Kinyarwanda', session: 30, sms: 'Yego', email: 'Yego' },
  }
}

const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)
export function AppProvider({ children }) {
  const [db, setDb] = useState(seed)
  const [uid_, setUid] = useState(() => sessionStorage.getItem('umc-uid'))
  const [toast, setToast] = useState(null)
  const user = db.users.find(u => u.id === uid_) || null
  const set = useCallback((k, fn) => setDb(d => ({ ...d, [k]: typeof fn === 'function' ? fn(d[k]) : fn })), [])
  const say = (m, tone = 'ok') => { setToast({ m, tone }); setTimeout(() => setToast(null), 3200) }
  const unit = id => db.units.find(u => u.id === id)
  const cellOf = v => unit(v)?.parentId
  const lvl = k => (user ? db.perm[k]?.[ROLES.indexOf(user.role)] || 0 : 0)
  const inScope = r => !user ? false : user.role === 'SUPER_ADMIN' || user.role === 'SECTOR' || (user.role === 'CELL' && r.cellId === user.unitId) || (user.role === 'VILLAGE' && r.villageId === user.unitId)
  const log = (action, text, rec = {}) => set('audit', a => [{ id: uid('a'), at: TODAY + ' ' + new Date().toTimeString().slice(0, 5), user: user.name, role: user.role, action, unit: rec.villageId || user.unitId, text, villageId: rec.villageId || (user.role === 'VILLAGE' ? user.unitId : ''), cellId: rec.cellId || (user.role === 'CELL' ? user.unitId : '') }, ...a])
  const login = (phone, pw) => {
    const u = db.users.find(x => x.phone === phone.trim())
    if (!u || u.password !== pw) return 'Telefoni cyangwa ijambo ry’ibanga ntibikwiye.'
    if (u.status !== 'ACTIVE') return 'Konti yahagaritswe. Vugana na Super Admin.'
    sessionStorage.setItem('umc-uid', u.id); setUid(u.id); return null
  }
  const logout = () => { sessionStorage.removeItem('umc-uid'); setUid(null) }
  const value = { db, set, user, login, logout, say, toast, unit, cellOf, lvl, can: k => lvl(k) > 0, full: k => lvl(k) === 2, inScope, scope: l => l.filter(inScope), log }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
