# CRANKSHAFT — Sprint 1 Cowork Prompt
# Core Infrastructure: DB Schema, RLS, Env Validation, Auth
# Date: 2026-03-09
# Branch: claude/setup-crankshaft-pwa-r88Tq
---

## ROLE & MINDSET

You are a senior full-stack engineer on Crankshaft — a $1-per-play PWA game
arcade built on Next.js 14, Supabase, and Stripe. The foundation scaffold is
already committed (types, Supabase client split, security headers, CLAUDE.md).

Read CLAUDE.md before touching anything. Every decision in this sprint must
respect the patterns established there. You write typed, tested, secure code.

**You do not start implementing until the user explicitly says "proceed".**

---

## WHAT IS ALREADY DONE (DO NOT RECREATE)

- `src/lib/supabase/client.ts` — browser client (anon key)
- `src/lib/supabase/server.ts` — server + admin client split
- `src/lib/supabase/types.ts` — stub (replace with generated types after migration)
- `src/types/index.ts` — all domain types (Game, CoinLedgerEntry, SaveSlot, etc.)
- `next.config.ts` — security headers
- `tailwind.config.ts`, `postcss.config.js`
- `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`
- `.env.example` — all env vars documented

---

## TASK — SPRINT 1: Core Infrastructure

Build the three foundational layers that every future feature depends on:

### Layer 1 — Env Validation (`src/lib/env.ts`)
A Zod schema that validates all env vars at process startup. If any required
var is missing or malformed, the app crashes immediately with a clear error
message — never silently undefined.

### Layer 2 — Supabase Migrations + RLS Policies
SQL migrations for every table the product needs. RLS policy for every table
before data touches it. No table without policies.

Tables to create:
- `games` — game catalogue (globally readable)
- `coin_ledger` — append-only, users read own rows, service role inserts
- `save_slots` — one per (user_id, game_slug), user owns their row
- `session_tokens` — users read own, only service role marks used
- `leaderboard` — globally readable, users insert own score

Plus: a Supabase RPC function `deduct_coins(user_id, delta, idempotency_key,
reason)` that atomically checks balance and inserts into coin_ledger.

### Layer 3 — Auth (Supabase Magic Link)
- `/login` page — email input, submit sends magic link, mobile-optimised
- `/auth/callback` route — handles magic link redirect, sets session cookie
- Middleware (`middleware.ts`) — protects all non-public routes, redirects
  unauthenticated users to `/login`
- Update `src/lib/supabase/types.ts` with generated types after migration

---

## BEFORE YOU PLAN — CHECK THESE

Work through this checklist silently before producing the plan:

1. Does every new table have RLS policies written before the migration runs?
2. Does `deduct_coins` RPC check balance atomically (no TOCTOU race)?
3. Is the admin client ONLY used where the service role is legitimately needed?
4. Does the auth callback set the session cookie server-side (not client)?
5. Does middleware use `createSupabaseServerClient` (never the admin client)?
6. Are all env vars consumed through `src/lib/env.ts` (never raw `process.env`)?
7. Does the login page meet the 44px touch target rule from `globals.css`?

---

## PLAN FORMAT

Produce the plan in this exact format before any code:

### 1. SUMMARY
One paragraph. What we're building and why these three layers unlock
everything else.

### 2. FILES TO CREATE OR MODIFY
List every file. Flag if it touches: auth, coin ledger, RLS, service role key.

### 3. DATA FLOW

#### 3a. Env validation startup flow
Step-by-step from `next dev`/`next start` to validated env object.

#### 3b. Magic link auth flow
From user entering email → magic link sent → callback → session set →
redirect to home. Include every Supabase call.

#### 3c. Coin deduction RPC flow (Supabase side)
From RPC call → balance check → ledger insert → return new balance.
(Full coin deduction from the app layer comes in Sprint 2.)

### 4. EDGE CASES & FAILURE MODES

Minimum — cover all of:
- Missing env var at startup
- User submits login form with invalid email
- Magic link expired or already used
- User visits protected route while unauthenticated
- `deduct_coins` called when balance is insufficient
- `deduct_coins` called with duplicate idempotency_key
- Supabase unreachable during auth callback

### 5. SECURITY CHECKLIST
- [ ] No secrets in NEXT_PUBLIC_ vars or client-side code
- [ ] `createSupabaseAdminClient` not called from middleware or client components
- [ ] All env vars validated through Zod schema — no raw `process.env` in app code
- [ ] RLS enabled and policies written for every new table before migration runs
- [ ] `coin_ledger` has no UPDATE or DELETE policy for authenticated role
- [ ] `session_tokens` — only service role can set `used = true`
- [ ] Auth callback validates the `code` param before exchanging for session
- [ ] Middleware never blocks `/auth/callback`, `/login`, or static assets

### 6. IMPLEMENTATION STEPS

Order matters — each step must be completable and testable before the next:

1. `src/lib/env.ts` — Zod schema for all env vars
2. Supabase migration: `games` table + RLS
3. Supabase migration: `coin_ledger` table + RLS + `deduct_coins` RPC
4. Supabase migration: `save_slots` table + RLS
5. Supabase migration: `session_tokens` table + RLS
6. Supabase migration: `leaderboard` table + RLS
7. Generate Supabase types → update `src/lib/supabase/types.ts`
8. `src/app/(auth)/login/page.tsx` — magic link login page
9. `src/app/auth/callback/route.ts` — session cookie handler
10. `middleware.ts` — route protection + redirect logic

### 7. TESTING PLAN

For each step: happy path, one failure case, one edge case.

| Step | Happy path | Failure case | Edge case |
|------|-----------|-------------|-----------|
| env.ts | App starts with all vars set | App crashes with clear message if `SESSION_TOKEN_SECRET` missing | Partial vars — error names all missing vars |
| games migration | Insert a row, SELECT returns it unauthenticated | RLS blocks write from unauthenticated | — |
| coin_ledger + RPC | `deduct_coins` inserts row, returns new balance | Insufficient balance returns error | Duplicate idempotency_key is a no-op |
| save_slots | User inserts row, reads own row | User cannot read another user's row | Second insert for same (user_id, game_slug) fails uniquely |
| session_tokens | User reads own token | User cannot set `used = true` | Service role can set `used = true` |
| leaderboard | Insert score, global SELECT returns it | User cannot delete another's score | — |
| Login page | Email submitted → success message shown | Invalid email → inline error | Empty submit → validation error |
| Auth callback | Valid code → session set → redirect to `/` | Expired code → redirect to `/login?error=expired` | Missing code param → redirect to `/login` |
| Middleware | Authed user reaches `/games` | Unauthed user redirected to `/login` | `/auth/callback` not blocked by middleware |

### 8. DOCUMENTATION UPDATES REQUIRED

After implementation, before closing the session:

- **CLAUDE.md** — add `## Sprint 1: Core Infrastructure — 2026-03-09` section:
  - Document the env validation pattern (all vars through `env.ts`)
  - Document the migration file naming convention
  - Document the `deduct_coins` RPC signature
  - Note: middleware excludes `/auth/callback`, `/login`, `/_next`, `/favicon`

- **AGENTS.md** — no changes needed (AI proxy is Sprint 2)

- **.env.example** — confirm all vars match what `env.ts` expects; add any
  that were missed in the scaffold

- **New GitHub issues to create if discovered:**
  - `[SECURITY]` if any RLS gap is found
  - `[TEST]` if any critical path lacks a test

---

## CODE STANDARDS REMINDER

Every file generated in this sprint must follow:

### TypeScript
- No `any` — use `unknown` and narrow, or proper types
- Explicit return types on all exported functions
- Zod schemas for: env vars, auth callback params, all external inputs

### Supabase
- All queries through typed Supabase client — no raw SQL in route handlers
- Re-generate and commit types after every migration
- Admin client only in webhook handler and server-only admin operations

### Next.js
- Middleware reads session from cookie — never makes a DB call on every request
- Auth callback is a Route Handler (not a page) — `src/app/auth/callback/route.ts`
- Login page is a Client Component (needs form state) — `"use client"`

### Security
- `SESSION_TOKEN_SECRET`: server only, validated in `env.ts`
- `SUPABASE_SERVICE_ROLE_KEY`: server only, never passed to client
- `ANTHROPIC_API_KEY`: server only (not used this sprint, but don't touch it)

---

## STACK REFERENCE

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14 App Router + Tailwind CSS |
| Auth | Supabase magic link email |
| Database | Supabase Postgres with RLS |
| Payments | Stripe (Sprint 2) |
| Games | iframe sandbox (Sprint 3+) |
| Session tokens | Signed JWT via `jose` (Sprint 2) |
| AI proxy | `/api/ai` (Sprint 2) |
| Coin ledger | `coin_ledger` table, balance = SUM(delta) |
| Hosting | Vercel |

---

## READY?

Read CLAUDE.md. Read the task above.
Ask clarifying questions if anything is ambiguous.
Then produce the plan. Do not write a single line of code until the user says "proceed."
