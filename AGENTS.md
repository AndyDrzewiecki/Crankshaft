# AGENTS.md — Crankshaft AI Model Guide

This file describes how AI models are used in Crankshaft, how they are routed,
and what each model needs to know about the domain to do its job well.

---

## Model Routing

The AI proxy at `POST /api/ai` routes to different backends based on `NODE_ENV`:

| Environment | Backend | Model |
|-------------|---------|-------|
| `development` | Ollama (local) | Configured per request (see below) |
| `production` | Anthropic API | `claude-sonnet-4-20250514` |

The `model` field in the request body selects the **role** (`"coder"` or `"narrator"`),
not a specific model name. The proxy resolves the actual model name from env vars.

---

## `/api/ai` Proxy Contract

### Request

```typescript
POST /api/ai
Authorization: Bearer <supabase-session-token>
Content-Type: application/json

{
  "model": "coder" | "narrator",
  "messages": [
    { "role": "system" | "user" | "assistant", "content": string }
  ],
  "sessionId": string   // optional — used for session isolation
}
```

### Response (success)

```typescript
200 OK
{
  "content": string,
  "model": string,         // actual model name used (e.g. "claude-sonnet-4-20250514")
  "usage": {
    "inputTokens": number,
    "outputTokens": number
  }
}
```

### Response (error)

```typescript
4xx | 5xx
{
  "error": string,
  "code": string
}
```

### Error codes

| Code | Meaning |
|------|---------|
| `UNAUTHORIZED` | No valid session token |
| `INVALID_REQUEST` | Request body failed Zod validation |
| `MODEL_ERROR` | Upstream AI call failed |
| `RATE_LIMITED` | Too many requests (future) |

---

## crankshaft-coder (Ollama / dev only)

**Purpose:** Generates and modifies game logic, saves game state, interprets player actions.

**Model:** `OLLAMA_CODER_MODEL` env var (default: `crankshaft-coder`, based on Qwen2.5)

**When to call:** When a game needs to:
- Generate a new scenario/map/puzzle on game start
- Update game state in response to player action
- Validate a player's solution
- Produce JSON game state for saving to `save_slots`

**Context window:** ~32k tokens. Keep game state summaries under 8k tokens.

**Temperature:** 0.7 for generation, 0.1 for state validation.

**What it knows about Crankshaft:**
- Games are ~1 hour playthroughs
- Each playthrough must be unique (seeded by session ID if possible)
- Game state is stored as JSON in `save_slots.state`
- When the game ends, it signals completion by returning `{ "completed": true, "score": number }`
- The proxy validates this shape with Zod before writing to Supabase

**Example system prompt pattern:**
```
You are the game engine for [GAME_TITLE].
Session ID: [SESSION_ID]
Player name: [DISPLAY_NAME]
Current state: [JSON_STATE or "NEW_GAME"]

Generate a unique scenario. Return valid JSON matching the GameState schema.
```

---

## crankshaft-narrator (Ollama / dev only)

**Purpose:** Writes narrative text, dialogue, flavour copy shown to the player.

**Model:** `OLLAMA_NARRATOR_MODEL` env var (default: `crankshaft-narrator`)

**When to call:** When a game needs to:
- Generate flavour text for a new scene
- Write NPC dialogue
- Produce a game-over or victory message
- Narrate the outcome of a player action

**Context window:** ~32k tokens. Keep conversation history under 4k tokens.

**Temperature:** 0.9 (creative, varied output expected).

**What it knows about Crankshaft:**
- Tone: punchy, slightly irreverent, mobile-friendly (short sentences)
- No content that violates Stripe/Vercel acceptable use policies
- Each response should be displayable in a mobile UI — max ~3 short paragraphs
- The proxy does NOT validate narrative content with Zod (it's free text)

**Example system prompt pattern:**
```
You are the narrator for [GAME_TITLE].
Write in [TONE] style. Be concise — this is a mobile game.
The player just [ACTION]. Narrate the result in 2-3 sentences.
```

---

## Production (Anthropic)

In production both `"coder"` and `"narrator"` roles use the same Anthropic model:
**`claude-sonnet-4-20250514`**

The system prompt differentiates the role. The proxy passes the full `messages`
array directly to the Anthropic Messages API.

Anthropic SDK usage (server-side only):

```typescript
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const response = await client.messages.create({
  model: "claude-sonnet-4-20250514",
  max_tokens: 2048,
  messages: requestMessages,
});
```

The `ANTHROPIC_API_KEY` is **never** passed to the client. The `@anthropic-ai/sdk`
package is only imported in `src/app/api/ai/route.ts`.

---

## Security Notes for AI Proxy

- All requests to `/api/ai` must include a valid Supabase session (validated server-side)
- The session token is validated via `createSupabaseServerClient().auth.getUser()` before any AI call
- AI responses that include game completion signals (`completed: true`) are validated with Zod before any database writes
- Prompt injection from player-controlled inputs must be escaped/sanitised before inclusion in system prompts
- Never include the `SESSION_TOKEN_SECRET` or any other secret in prompts

---

## Adding a New Model Role

1. Add the role to the `AiProxyRequest["model"]` union in `src/types/index.ts`
2. Add the Ollama env var to `.env.example` and document it
3. Update the routing logic in `src/app/api/ai/route.ts`
4. Update this file with the new role's purpose, prompting pattern, and temperature
