// Who issues a document, and where it waits, in one place.
// docTypes entries in settings: [name, enabled, issuerLevel]  (issuerLevel defaults to 'SECTOR')
export const LV = { VILLAGE: 'Umudugudu', CELL: 'Akagari', SECTOR: 'Umurenge' }

export const issuer = d => d.issuer || 'SECTOR'

// Levels a request travels through (village always files it).
//   VILLAGE-issued: village
//   CELL-issued:    village -> cell
//   SECTOR-issued:  village -> cell (verifies) -> sector
export const route = d => ({
  VILLAGE: ['VILLAGE'],
  CELL: ['VILLAGE', 'CELL'],
  SECTOR: ['VILLAGE', 'CELL', 'SECTOR'],
})[issuer(d)]

// Which level must act now (null once issued or rejected).
export const waitingAt = d =>
  d.status === 'SUBMITTED' ? (issuer(d) === 'VILLAGE' ? 'VILLAGE' : 'CELL')
    : d.status === 'CELL_VERIFIED' ? 'SECTOR' : null

// The status this role moves it to, or null if it is not their turn.
// Issuer level -> ISSUED, an intermediate reviewer -> CELL_VERIFIED.
export const nextFor = (d, role) =>
  waitingAt(d) !== role ? null : issuer(d) === role ? 'ISSUED' : 'CELL_VERIFIED'

// Position in the journey, for the step dots.
export const stepOf = d =>
  d.status === 'ISSUED' ? route(d).length : Math.max(0, route(d).indexOf(waitingAt(d)))