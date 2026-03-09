# CLAUDE.md — Crankshaft Developer Guide

This file is read by Claude Code at the start of every session.
It is the authoritative reference for conventions, patterns, and constraints.

---

## Product Overview

**Crankshaft** is a mobile-first PWA game arcade.
- Games cost $1 (coins) per playthrough
- Each playthrough lasts ~1 hour and is unique via AI generation
- Games run in sandboxed iframes hosted on separate Vercel deploys
- Auth is Supabase magic link (email only — no passwords, no OAuth)

---

## Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14 App Router + Tailwind CSS |
| Auth | Supabase magic link email |
| Database | Supabase Postgres with RLS |
| Payments | Stripe Checkout + webhooks |
| Games | iframe sandbox, separate Vercel deploys |
| Session tokens | Signed JWT (`jose`), single-use, Supabase-validated |
| AI proxy | `/api/ai` → Anthropic (prod) / Ollama (dev) |
| Coin ledger | `coin_ledger` table, balance = `SUM(delta)` |
| Save slots | `save_slots` table, `UNIQUE(user_id, game_slug)` |
| Leaderboard | Per-game, top 20, globally readable |
| Hosting | Vercel (main app + per-game deploys) |

---

## Directory Structure

```
src/
├── app/                    # Next.js App Router
│   ├── api/                # Route Handlers
│   │   ├── ai/             # AI proxy endpoint
│   │   ├── session-tokens/ # iframe token issuance
│   │   └── webhooks/
│   │       └── stripe/     # Stripe webhook handler
│   ├── (auth)/             # Auth pages (login, etc.)
│   ├── games/              # Game browser + game pages
│   └── layout.tsx
├── components/             # Shared UI components
├── lib/
│   ├── supabase/
│   │   ├── client.ts       # Browser client (anon key)
│   │   ├── server.ts       # Server client + admin client
│   │   └── types.ts        # Generated DB types (run supabase gen types)
│   └── env.ts              # Validated env vars (zod)
└── types/
    └── index.ts            # Domain types
```

---

## TypeScript Rules

- **Strict mode** — `strict: true` in tsconfig.json, no exceptions
- **No `any`** — use `unknown` and narrow it, or use a proper type
- **Explicit return types** on all exported functions
- **Zod for all external inputs**: API request bodies, env vars, AI responses
- Export types alongside implementations

---

## React / Next.js Rules

- **Server Components by default** — only add `"use client"` when you need browser APIs, event handlers, or React state
- **No `useEffect` for data fetching** — use RSC or SWR
- **Max 200 lines per component** — split into sub-components if longer
- **Mobile-first Tailwind** — write `sm:` overrides, not the reverse
- **All touch targets minimum 44×44px** — enforced in `globals.css`
- **Every async component needs loading + error states**

---

## Supabase Rules

- **RLS on every table — no exceptions.** Before creating a new table, write its RLS policies.
- **Never use `createSupabaseAdminClient()` from client-side code** — it uses the service role key which bypasses RLS
- **Use typed client** — `createBrowserClient<Database>` / `createServerClient<Database>` with the generated `Database` type
- **Re-generate types after every migration**: `supabase gen types typescript --project-id YOUR_ID > src/lib/supabase/types.ts`
- **No raw SQL in route handlers** — use Supabase client methods

---

## API Route Rules

Every Route Handler must:
1. Validate auth with `createSupabaseServerClient().auth.getUser()` on protected routes
2. Validate request body with a Zod schema before any logic
3. Return errors as `{ error: string, code: string }` with appropriate HTTP status
4. Log errors with context: `{ route, userId, timestamp, error }`

---

## Critical Paths — Extra Scrutiny Required

### 🔴 Coin Deduction
- Must be **atomic** — use a Supabase RPC/transaction, never two separate writes
- Must be **idempotent** — include an `idempotency_key` column, check it before inserting
- Must be **logged** — every deduction creates a `coin_ledger` row with `reason: "game_launch"`
- Pattern: call a Supabase RPC `deduct_coins(user_id, delta, idempotency_key, reason)` that checks balance and inserts atomically

### 🔴 Stripe Webhook
- **Verify signature first**: `stripe.webhooks.constructEvent(body, sig, secret)`
- **Must be idempotent**: store `stripe_event_id` and skip if already processed
- **Use admin client** (`createSupabaseAdminClient`) to write coin_ledger — the webhook has no user session
- Only the `payment_intent.succeeded` event triggers coin credit

### 🔴 iframe Session Tokens
- Issued by `/api/session-tokens` after coin deduction succeeds
- Signed with `SESSION_TOKEN_SECRET` using `jose` (HS256)
- **Single-use**: mark `used = true` in `session_tokens` table on first validation
- **Short-lived**: expire in 5 minutes (`exp = now + 300s`)
- Game iframe validates the token via a back-channel call to `/api/session-tokens/validate`

### 🔴 AI Proxy
- Route: `POST /api/ai`
- **Requires valid user session** — validate before calling any AI model
- **API key never leaves server** — `ANTHROPIC_API_KEY` is server-only
- Routing logic: `NODE_ENV === "production"` → Anthropic; `development` → Ollama
- Response must be validated with Zod before returning to client

### 🔴 Save Slot Deletion
- When a game session completes, `save_slots` row must be deleted
- This deletion **must** happen atomically with revoking iframe access
- Use a Supabase RPC that deletes the save slot and marks the session token as used in one transaction

### 🔴 Supabase RLS
- RLS policy required before any data touches a new table
- Minimum policies: `SELECT` (own rows only), `INSERT` (own rows only), `UPDATE` (own rows only), `DELETE` (own rows only)
- `coin_ledger` is append-only for users — no `UPDATE` or `DELETE` policy for the `authenticated` role
- `session_tokens` — users can read their own tokens but cannot update them (only service role can mark as used)

---

## Environment Variables

All documented in `.env.example`. Key rules:
- `NEXT_PUBLIC_` prefix = safe to expose to browser. **Only** use for: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `STRIPE_PUBLISHABLE_KEY`, `APP_URL`
- **Never** add `NEXT_PUBLIC_` to: `ANTHROPIC_API_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `SESSION_TOKEN_SECRET`

Env vars are validated at startup via `src/lib/env.ts` (Zod). If a required var is missing, the app crashes on startup with a clear error — never silently undefined.

---

## How to Add a New Game

1. Create the game as a separate Next.js project, deploy to Vercel
2. Add a row to the `games` table with the game's `iframe_url`, `slug`, `coin_cost`
3. The game iframe must call `/api/session-tokens/validate?token=TOKEN` on load — if invalid, show error
4. Add the game's domain to `next.config.ts` `images.remotePatterns` if it serves images

---

## Session History

### Initial Scaffold — 2026-03-09
- Created Next.js 14 App Router project from scratch
- Established all foundational patterns: Supabase client split (browser/server/admin), typed clients, strict TypeScript, RLS-first approach
- Created `src/types/index.ts` with all domain types
- Security headers in `next.config.ts`
- Documented all critical paths in this file
