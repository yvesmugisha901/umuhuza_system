# UMC API (Express + Prisma + PostgreSQL)

## First run
```
cd backend
npm install
npm run db:up            # PostgreSQL 16 in Docker (or use your own and edit .env)
npm run db:migrate -- --name init
npm run db:seed
npm run dev              # http://localhost:4000/health
npm test                 # scope-leak, permission and lifecycle tests
```
`.env` is copied from `.env.example`; set a long random `JWT_SECRET` before deploying.
Tests run against the database in `DATABASE_URL`, so point them at a dev database, never production.

## Demo accounts (password `umc12345`)
| Phone | Role | Unit |
|---|---|---|
| 0788000001 | Super Admin | all |
| 0788000002 | Sector officer | Gisozi |
| 0788000003 | Cell officer | Ruhango |
| 0788000004 | Village leader | Murambi |
| 0788000005 | Village leader (tests) | Rugunga |
| 0788000006 | Cell officer (tests) | Musezero |

## Endpoints (`/api/v1`)
- `POST /auth/login | refresh | logout | change-password`, `GET /me`
- `GET/POST /units`, `GET /units/coverage`, `GET/PATCH /units/:id`
- `GET/POST /users`, `GET/PATCH /users/:id`, `POST /users/:id/suspend | reset-password`
- `GET /roles`, `GET /roles/permissions`, `PUT /roles/:id/permissions`
- `GET /audit`

Every POST/PUT/PATCH must send header `X-UMC-Client: web` (CSRF guard). Errors are `{ code, message, details }`.

## Rules baked in
- Scope: `src/lib/scope.js` is the only place scope filters are built. Out-of-scope ids return 404.
- Only the Super Admin has `user.create`. Sector/cell officers may reset passwords of users in units below theirs.
- No national ID is stored in v1 (decision). Resident duplicate checks will use name + date of birth + village.
