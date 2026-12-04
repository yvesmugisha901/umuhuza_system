// Single source of truth for permission codes and the default role matrix.
// The matrix is stored in the database and editable on the Roles screen;
// these defaults are only used by the seed.

export const PERMISSIONS = [
  ['dashboard.view', 'View dashboard', 'Dashboard'],
  ['resident.view', 'View residents', 'Residents'],
  ['resident.create', 'Register residents', 'Residents'],
  ['resident.update', 'Edit residents', 'Residents'],
  ['resident.delete_request', 'Request resident deletion', 'Residents'],
  ['resident.delete_approve', 'Approve resident deletion', 'Residents'],
  ['household.manage', 'Manage households', 'Residents'],
  ['move.view', 'View moves', 'Moves'],
  ['move.create', 'Record moves', 'Moves'],
  ['incoming.view', 'View incoming residents', 'Incoming'],
  ['incoming.create', 'Submit incoming residents', 'Incoming'],
  ['incoming.verify', 'Verify or reject incoming residents', 'Incoming'],
  ['document.view', 'View document requests', 'Documents'],
  ['document.create', 'Submit document requests', 'Documents'],
  ['document.verify', 'Verify document requests (cell)', 'Documents'],
  ['document.approve', 'Approve and issue documents (sector)', 'Documents'],
  ['document.process', 'Issue or forward document requests', 'Documents'],
  ['case.view', 'View cases', 'Cases'],
  ['case.create', 'Open cases', 'Cases'],
  ['case.escalate', 'Escalate cases', 'Cases'],
  ['case.resolve', 'Resolve cases', 'Cases'],
  ['report.view', 'View reports', 'Reports'],
  ['report.export', 'Export reports', 'Reports'],
  ['user.view', 'View users', 'Administration'],
  ['user.create', 'Create users', 'Administration'],
  ['user.update', 'Edit users', 'Administration'],
  ['user.suspend', 'Suspend users', 'Administration'],
  ['user.reset_password', 'Reset passwords', 'Administration'],
  ['unit.view', 'View units', 'Administration'],
  ['unit.manage', 'Create and edit units', 'Administration'],
  ['role.view', 'View roles', 'Administration'],
  ['role.manage', 'Edit role permissions', 'Administration'],
  ['backup.manage', 'Run backups and restore', 'Administration'],
  ['settings.manage', 'Manage settings', 'Administration'],
  ['audit.view', 'View audit log', 'Administration'],
];

export const ROLES = [
  { code: 'SUPER_ADMIN', name: 'Super Admin', unitType: null },
  { code: 'SECTOR', name: 'Umurenge (Sector officer)', unitType: 'SECTOR' },
  { code: 'CELL', name: 'Akagari (Cell officer)', unitType: 'CELL' },
  { code: 'VILLAGE', name: 'Umudugudu (Village leader)', unitType: 'VILLAGE' },
  { code: 'ISIBO', name: 'Isibo (Isibo leader)', unitType: 'ISIBO' },
];

const READ = ['dashboard.view', 'resident.view', 'move.view', 'incoming.view', 'document.view', 'case.view', 'report.view'];

export const DEFAULT_MATRIX = {
  // Super Admin manages the system; business records are read-only.
  SUPER_ADMIN: [
    ...READ, 'report.export',
    'user.view', 'user.create', 'user.update', 'user.suspend', 'user.reset_password',
    'unit.view', 'unit.manage', 'role.view', 'role.manage',
    'backup.manage', 'settings.manage', 'audit.view',
  ],
  SECTOR: [
    ...READ, 'report.export',
    'resident.update', 'resident.delete_approve',
    'document.approve', 'document.process', 'case.resolve',
    'user.view', 'user.reset_password', 'unit.view', 'audit.view',
  ],
  CELL: [
    ...READ, 'report.export',
    'resident.create', 'resident.update', 'resident.delete_request', 'household.manage',
    'move.create', 'incoming.verify', 'document.verify', 'document.process',
    'case.create', 'case.escalate', 'case.resolve',
    'user.view', 'user.reset_password', 'unit.view',
  ],
  VILLAGE: [
    ...READ,
    'resident.create', 'resident.update', 'resident.delete_request', 'household.manage',
    'move.create', 'incoming.create', 'document.create', 'document.process',
    'case.create', 'case.escalate', 'case.resolve',
    'unit.view',
  ],
  // Lowest level: registers residents and raises cases and document requests.
  // No deletion requests and no report export: the village reviews and escalates.
  // A case the isibo settles itself can be resolved here; otherwise it is escalated.
  ISIBO: [
    ...READ,
    'resident.create', 'resident.update', 'household.manage',
    'move.create', 'incoming.create', 'document.create',
    'case.create', 'case.escalate', 'case.resolve',
    'unit.view',
  ],
};