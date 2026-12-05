import { createContext, useContext, useState, useCallback, useEffect } from 'react'
import { post, api, listAll, setAuthLostHandler, ApiError } from './api.js'
export const ROLES = ['SUPER_ADMIN', 'SECTOR', 'CELL', 'VILLAGE', 'ISIBO']
export const ROLE_LABEL = { SUPER_ADMIN: 'Super Admin', SECTOR: 'Umurenge', CELL: 'Akagari', VILLAGE: 'Umudugudu', ISIBO: 'Isibo' }
export const TODAY = new Date().toISOString().slice(0, 10)
export const uid = p => p + Math.random().toString(36).slice(2, 8)
export const DEMO_PASSWORD = 'umc12345'

// 0 none · 1 view/limited · 2 full in own scope
// columns: Super Admin, Umurenge, Akagari, Umudugudu, Isibo
export const USE = [
  ['resident.write', 'Kwandika / guhindura umuturage', [2, 1, 1, 2, 2]],
  ['resident.delete', 'Gusiba umuturage (bisaba kwemezwa)', [2, 2, 0, 0, 0]],
  ['id.view', 'Kureba indangamuntu yuzuye', [2, 0, 1, 2, 2]],
  ['move.write', 'Kwandika kwimuka n’abinjiye', [2, 1, 1, 2, 2]],
  ['incoming.verify', 'Kugenzura abinjiye', [2, 1, 2, 0, 0]],
  ['doc.request', 'Gutanga ubusabe bw’icyangombwa', [2, 1, 1, 2, 2]],
  ['doc.verify', 'Kugenzura ubusabe (Akagari)', [2, 1, 2, 0, 0]],
  ['doc.approve', 'Kwemeza no gutanga icyangombwa', [2, 2, 0, 0, 0]],
  ['case.write', 'Kwandika ikibazo', [2, 2, 2, 2, 2]],
  ['case.resolve', 'Kohereza / gukemura ikibazo', [2, 2, 2, 1, 1]],
  ['report.view', 'Kureba raporo (mu rwego rwe)', [2, 2, 2, 1, 1]],
  ['report.export', 'Kuramo CSV / PDF', [2, 2, 2, 0, 0]],
  ['backup', 'Backup & restore', [2, 1, 0, 0, 0]],
  ['users', 'Gucunga abakoresha', [2, 1, 0, 0, 0]],
  ['units', 'Gucunga inzego (units)', [2, 0, 0, 0, 0]],
  ['roles', 'Uburenganzira n’inshingano', [2, 0, 0, 0, 0]],
  ['settings', 'Igenamiterere rya sisitemu', [2, 0, 0, 0, 0]],
  ['audit', 'Kureba audit log', [2, 1, 0, 0, 0]],
]

// Starting state. Units, users and every record list are loaded from the API after login,
// so no sector, cell or village is built into the app any more.
// Only the settings (document types, reasons), backups and the local audit log are still local.
function seed() {
  const perm = {}; USE.forEach(([k, , v]) => (perm[k] = [...v]))
  return {
    units: [], users: [], residents: [], moves: [], incoming: [], documents: [], cases: [], perm,
    backups: [], audit: [],
    settings: { docTypes: [['Icyemezo cy’aho utuye', true], ['Icyemezo cy’ubukwe', true]], reasons: [['Akazi', true], ['Gushaka aho kuba', true], ['Ishuri', true]], lang: 'Kinyarwanda', session: 30, sms: 'Yego', email: 'Yego' },
  }
}

// ---------------------------------------------------------------------------
// API connection
// ---------------------------------------------------------------------------
// Every unit (sector, cell, village, isibo) uses its real database id as its id, so the same
// name can exist under different parents (for example a village in two different sectors).
const toUser = u => ({
  id: u.id, name: u.fullName, phone: u.phone, email: u.email || '', role: u.role.code,
  unitId: u.unit ? u.unit.id : '',
  unitName: u.unit?.name || '', apiUnitId: u.unit?.id ?? null,
  status: u.status, mustChangePassword: u.mustChangePassword, permissions: u.permissions || [],
})
const toUnits = list => list.map(u => ({
  id: u.id, apiId: u.id, type: u.type, name: u.name, isActive: u.isActive,
  parentId: u.parentId || undefined,
}))

// API records -> the shapes the pages already use.
// L(id) is kept so the mappers keep their shape; unit ids are already the real ids.
const day = d => (d ? String(d).slice(0, 10) : '')
const toResident = (r, L) => ({ id: r.id, name: r.fullName, nid: r.nid || '', phone: r.phone || '', dob: day(r.dob), sex: r.sex || '', marital: r.marital || '', household: r.household || '', cellId: L(r.cellId), villageId: L(r.villageId), isiboId: r.isiboId || null, status: r.status, deleteRequested: r.deleteRequested })
const toMove = (m, L) => ({ id: m.id, name: m.fullName, type: m.type, villageId: L(m.villageId), cellId: L(m.cellId), isiboId: m.isiboId || null, date: day(m.date), place: m.place || '' })
const toIncoming = (i, L) => ({ id: i.id, name: i.fullName, phone: i.phone || '', villageId: L(i.villageId), cellId: L(i.cellId), isiboId: i.isiboId || null, date: day(i.date), from: i.fromPlace || '—', reason: i.reason || '—', status: i.status, note: i.note || '' })
const toCase = (c, L) => ({ id: c.id, resident: c.residentName, residentId: c.residentId, villageId: L(c.villageId), cellId: L(c.cellId), isiboId: c.isiboId || null, origin: c.origin, category: c.category || '', date: day(c.createdAt), status: c.status, text: c.text, files: c.attachments || [], events: (c.events || []).map(e => [e.action, e.level, day(e.at), e.note || '']) })
const LVN = { ISIBO: 'Isibo', VILLAGE: 'Umudugudu', CELL: 'Akagari', SECTOR: 'Umurenge' }
const toDoc = (d, L) => ({ id: d.id, ref: d.ref, type: d.type, resident: d.residentName, residentId: d.residentId, villageId: L(d.villageId), cellId: L(d.cellId), isiboId: d.isiboId || null, date: day(d.createdAt), status: d.status, currentLevel: d.currentLevel, note: d.note || '', files: d.attachments || [], history: (d.events || []).map(e => `${e.action} · ${LVN[e.level] || e.level}${e.note ? ' · ' + e.note : ''}`) })
// Old front-end permission keys -> real backend permission codes (any one is enough).
const API_PERM = {
  'resident.write': ['resident.create', 'resident.update'], 'resident.delete': ['resident.delete_request', 'resident.delete_approve'],
  'move.write': ['move.create'], 'incoming.verify': ['incoming.verify'],
  'doc.request': ['document.create'], 'doc.verify': ['document.verify'], 'doc.approve': ['document.approve'], 'doc.process': ['document.process'],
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

  // Never returns undefined: pages call unit(x).name, and an isibo leader's units can arrive
  // after the first render (or without the parent village/cell).
  const unit = id => {
    const u = db.units.find(x => x.id === id)
    if (u) return u
    if (user && id === user.unitId) return { id, type: user.role, name: user.unitName, parentId: undefined }
    return { id, type: '', name: '—', parentId: undefined }
  }
  const cellOf = v => unit(v)?.parentId

  // Name of the sector the signed-in user works in ('' for Super Admin).
  let su = user?.unitId ? unit(user.unitId) : null
  for (let i = 0; su && su.type !== 'SECTOR' && su.parentId && i < 4; i++) su = unit(su.parentId)
  const sectorName = su && su.type === 'SECTOR' ? su.name : ''

  const lvl = k => !user ? 0 : API_PERM[k] ? (anyOf(API_PERM[k]) ? 2 : 0) : db.perm[k]?.[ROLES.indexOf(user.role)] || 0
  const can = k => lvl(k) > 0
  const full = k => !user ? false : API_FULL[k] ? anyOf(API_FULL[k]) : lvl(k) === 2
  const inScope = r => !user ? false
    : user.role === 'SUPER_ADMIN' || user.role === 'SECTOR'
    || (user.role === 'CELL' && r.cellId === user.unitId)
    || (user.role === 'VILLAGE' && r.villageId === user.unitId)
    || (user.role === 'ISIBO' && r.isiboId === user.unitId)
  // Local audit log, only for the pages that are still mock. The real audit log is written by the API.
  const log = (action, text, rec = {}) => set('audit', a => [{ id: uid('a'), at: TODAY + ' ' + new Date().toTimeString().slice(0, 5), user: user.name, role: user.role, action, unit: rec.villageId || user.unitId, text, villageId: rec.villageId || (user.role === 'VILLAGE' ? user.unitId : ''), cellId: rec.cellId || (user.role === 'CELL' ? user.unitId : '') }, ...a])

  // Loads units, users and every record list. Pages call reload() after each save.
  const loadCore = useCallback(async u => {
    if (u.mustChangePassword) return // the API refuses everything else until the password is changed
    try {
      const hp = c => u.permissions.includes(c)
      const [units, users] = await Promise.all([hp('unit.view') ? listAll('/units') : null, hp('user.view') ? listAll('/users') : null])
      const ul = units ? toUnits(units) : null
      const L = id => id // unit ids are the database ids everywhere
      const safe = p => listAll(p).catch(() => null) // a missing record list must not block login
      const [res, mv, inc, cs, dc] = await Promise.all([safe('/residents'), safe('/moves'), safe('/incoming'), safe('/cases'), safe('/documents')])
      setDb(d => ({
        ...d,
        ...(ul && { units: ul }),
        ...(users && { users: users.map(toUser) }),
        ...(res && { residents: res.map(r => toResident(r, L)) }),
        ...(mv && { moves: mv.map(m => toMove(m, L)) }),
        ...(inc && { incoming: inc.map(i => toIncoming(i, L)) }),
        ...(cs && { cases: cs.map(c => toCase(c, L)) }),
        ...(dc && { documents: dc.map(x => toDoc(x, L)) }),
      }))
    } catch { /* pages show their own errors */ }
  }, [])

  // Units and records are loaded BEFORE the user is set, so no page renders with a half-empty list.
  useEffect(() => {
    setAuthLostHandler(() => setUser(null))
    api('/me').then(async r => { const u = toUser(r.user); await loadCore(u); setUser(u) }).catch(() => {}).finally(() => setLoading(false))
  }, [loadCore])

  const login = async (phone, pw) => {
    try {
      const r = await post('/auth/login', { phone: phone.trim(), password: pw })
      const u = toUser(r.user); await loadCore(u); setUser(u); return null
    } catch (e) { return fail(e) }
  }
  const logout = async () => { await post('/auth/logout').catch(() => {}); setUser(null); setDb(seed()) }
  const changePassword = async (currentPassword, newPassword) => {
    try {
      const r = await post('/auth/change-password', { currentPassword, newPassword })
      const u = toUser(r.user); await loadCore(u); setUser(u); return null
    } catch (e) { return fail(e) }
  }

  const value = {
    db, set, user, loading, login, logout, changePassword, reload: () => user && loadCore(user), say, toast,
    unit, cellOf, sectorName, lvl, can, full, has: c => perms.includes(c), inScope, scope: l => l.filter(inScope), log,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}