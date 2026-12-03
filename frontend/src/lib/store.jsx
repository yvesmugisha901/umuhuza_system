// FRONTEND -> frontend/src/lib/store.jsx  (complete file, replaces the old one)
import { createContext, useContext, useState, useCallback, useEffect } from 'react'
import { post, api, listAll, setAuthLostHandler, ApiError } from './api.js'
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

// ---------------------------------------------------------------------------
// API connection
// ---------------------------------------------------------------------------
// The API uses real ids. The mock pages (residents, documents, cases...) still use ids like 'murambi'.
// slug(name) gives every API unit the old-style id, so those pages keep working until their modules exist.
const slug = n => n.toLowerCase().replace(/\s+/g, '-')
const SEED_UNITS = seed().units

const toUser = u => ({
  id: u.id, name: u.fullName, phone: u.phone, email: u.email || '', role: u.role.code,
  unitId: u.unit ? slug(u.unit.name) : 'gisozi', unitName: u.unit?.name || '', apiUnitId: u.unit?.id ?? null,
  status: u.status, mustChangePassword: u.mustChangePassword, permissions: u.permissions || [],
})
const toUnits = list => {
  const by = Object.fromEntries(list.map(u => [u.id, u]))
  return list.map(u => ({ id: slug(u.name), apiId: u.id, type: u.type, name: u.name, isActive: u.isActive, parentId: by[u.parentId] ? slug(by[u.parentId].name) : undefined }))
}

// Old front-end permission keys -> real backend permission codes (any one is enough).
const API_PERM = {
  'resident.write': ['resident.create', 'resident.update'], 'resident.delete': ['resident.delete_request', 'resident.delete_approve'],
  'move.write': ['move.create'], 'incoming.verify': ['incoming.verify'],
  'doc.request': ['document.create'], 'doc.verify': ['document.verify'], 'doc.approve': ['document.approve'],
  'case.write': ['case.create'], 'case.resolve': ['case.resolve', 'case.escalate'],
  'report.view': ['report.view'], 'report.export': ['report.export'],
  backup: ['backup.manage'], users: ['user.view'], units: ['unit.view'], roles: ['role.view'], settings: ['settings.manage'], audit: ['audit.view'],
}
const API_FULL = { users: ['user.create'], units: ['unit.manage'], roles: ['role.manage'] }

const MSG = {
  INVALID_CREDENTIALS: 'Telefoni cyangwa ijambo ry’ibanga ntibikwiye.',
  ACCOUNT_LOCKED: 'Konti ifunze by’agateganyo. Ongera ugerageze nyuma y’iminota 15.',
  ACCOUNT_SUSPENDED: 'Konti yahagaritswe. Vugana na Super Admin.',
  RATE_LIMITED: 'Wagerageje inshuro nyinshi. Gerageza nyuma.',
  WRONG_PASSWORD: 'Ijambo ry’ibanga rya none ntiriryo.',
  SAME_PASSWORD: 'Hitamo ijambo ry’ibanga rishya ritandukanye n’irya none.',
  VALIDATION_ERROR: 'Ijambo ry’ibanga rigomba kugira nibura inyuguti 8.',
}
const fail = e => MSG[e.code] || (e instanceof ApiError ? e.message : 'Seriveri ntisubiza. Reba interineti.')

const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)
export function AppProvider({ children }) {
  const [db, setDb] = useState(seed)
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [toast, setToast] = useState(null)
  const set = useCallback((k, fn) => setDb(d => ({ ...d, [k]: typeof fn === 'function' ? fn(d[k]) : fn })), [])
  const say = (m, tone = 'ok') => { setToast({ m, tone }); setTimeout(() => setToast(null), 3200) }
  const perms = user?.permissions || []
  const anyOf = codes => codes.some(c => perms.includes(c))

  const unit = id => {
    const u = db.units.find(x => x.id === id), s = SEED_UNITS.find(x => x.id === id)
    return u ? { ...u, parentId: u.parentId ?? s?.parentId } : s // a village leader's API list has no parent cell
  }
  const cellOf = v => unit(v)?.parentId
  const lvl = k => !user ? 0 : API_PERM[k] ? (anyOf(API_PERM[k]) ? 2 : 0) : db.perm[k]?.[ROLES.indexOf(user.role)] || 0
  const can = k => lvl(k) > 0
  const full = k => !user ? false : API_FULL[k] ? anyOf(API_FULL[k]) : lvl(k) === 2
  const inScope = r => !user ? false : user.role === 'SUPER_ADMIN' || user.role === 'SECTOR' || (user.role === 'CELL' && r.cellId === user.unitId) || (user.role === 'VILLAGE' && r.villageId === user.unitId)
  // Local audit log, only for the pages that are still mock. The real audit log is written by the API.
  const log = (action, text, rec = {}) => set('audit', a => [{ id: uid('a'), at: TODAY + ' ' + new Date().toTimeString().slice(0, 5), user: user.name, role: user.role, action, unit: rec.villageId || user.unitId, text, villageId: rec.villageId || (user.role === 'VILLAGE' ? user.unitId : ''), cellId: rec.cellId || (user.role === 'CELL' ? user.unitId : '') }, ...a])

  const loadCore = useCallback(async u => {
    if (u.mustChangePassword) return // the API refuses everything else until the password is changed
    try {
      const hp = c => u.permissions.includes(c)
      const [units, users] = await Promise.all([hp('unit.view') ? listAll('/units') : null, hp('user.view') ? listAll('/users') : null])
      setDb(d => ({ ...d, ...(units && { units: toUnits(units) }), ...(users && { users: users.map(toUser) }) }))
    } catch { /* pages show their own errors */ }
  }, [])

  useEffect(() => {
    setAuthLostHandler(() => setUser(null))
    api('/me').then(async r => { const u = toUser(r.user); setUser(u); await loadCore(u) }).catch(() => {}).finally(() => setLoading(false))
  }, [loadCore])

  const login = async (phone, pw) => {
    try {
      const r = await post('/auth/login', { phone: phone.trim(), password: pw })
      const u = toUser(r.user); setUser(u); await loadCore(u); return null
    } catch (e) { return fail(e) }
  }
  const logout = async () => { await post('/auth/logout').catch(() => {}); setUser(null); setDb(seed()) }
  const changePassword = async (currentPassword, newPassword) => {
    try {
      const r = await post('/auth/change-password', { currentPassword, newPassword })
      const u = toUser(r.user); setUser(u); await loadCore(u); return null
    } catch (e) { return fail(e) }
  }

  const value = {
    db, set, user, loading, login, logout, changePassword, reload: () => user && loadCore(user), say, toast,
    unit, cellOf, lvl, can, full, has: c => perms.includes(c), inScope, scope: l => l.filter(inScope), log,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}