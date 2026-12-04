export const LV = { VILLAGE: 'Umudugudu', CELL: 'Akagari', SECTOR: 'Umurenge' }
export const LADDER = ['VILLAGE', 'CELL', 'SECTOR']

// Level that must act now (null once issued or rejected).
export const waitingAt = d => (d.status === 'SUBMITTED' ? d.currentLevel : null)
export const canAct = (d, role) => waitingAt(d) === role
export const canForward = (d, role) => canAct(d, role) && role !== 'SECTOR'
export const stepOf = d => Math.max(0, LADDER.indexOf(d.currentLevel))