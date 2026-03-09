/**
 * Crankshaft domain types.
 * Keep these in sync with your Supabase schema.
 * All types should be strict — no `any`.
 */

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export type AuthUser = {
  id: string;
  email: string;
  createdAt: string;
};

// ---------------------------------------------------------------------------
// Games
// ---------------------------------------------------------------------------

export type Game = {
  slug: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  /** URL of the separately-deployed game iframe (Vercel deploy) */
  iframeUrl: string;
  /** Cost in coins to launch one playthrough */
  coinCost: number;
  /** Approximate playthrough duration in minutes */
  durationMinutes: number;
  publishedAt: string;
};

// ---------------------------------------------------------------------------
// Coins (critical path 🔴)
// ---------------------------------------------------------------------------

/**
 * A single entry in the coin_ledger table.
 * A user's balance = SUM(delta) for their user_id.
 * Positive delta = coins added (purchase, refund).
 * Negative delta = coins spent (game launch).
 */
export type CoinLedgerEntry = {
  id: string;
  userId: string;
  delta: number;
  reason: CoinLedgerReason;
  /** Idempotency key — prevents double-spend */
  idempotencyKey: string;
  referenceId: string | null;
  createdAt: string;
};

export type CoinLedgerReason =
  | "purchase"      // Stripe payment completed
  | "game_launch"   // Player launched a game (negative delta)
  | "refund"        // Manual or Stripe refund
  | "bonus";        // Promotional coins

// ---------------------------------------------------------------------------
// Game sessions / save slots (critical path 🔴)
// ---------------------------------------------------------------------------

/**
 * A save slot persists AI-generated game state for one playthrough.
 * It is UNIQUE(user_id, game_slug) — one active slot per game per user.
 * The slot is deleted when the game session completes, which simultaneously
 * revokes iframe access.
 */
export type SaveSlot = {
  id: string;
  userId: string;
  gameSlug: string;
  /** JSON blob — AI-generated game state, structure varies by game */
  state: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

// ---------------------------------------------------------------------------
// iframe Session Tokens (critical path 🔴)
// ---------------------------------------------------------------------------

/**
 * A single-use JWT that grants a user access to one game iframe.
 * Issued when a game is launched, validated by the game iframe on load.
 * Marked as used in Supabase immediately on first validation.
 */
export type SessionToken = {
  id: string;
  userId: string;
  gameSlug: string;
  saveSlotId: string;
  used: boolean;
  expiresAt: string;
  createdAt: string;
};

/** Payload embedded inside the signed JWT */
export type SessionTokenPayload = {
  jti: string;       // Token ID (maps to SessionToken.id)
  sub: string;       // User ID
  gameSlug: string;
  saveSlotId: string;
  exp: number;       // Unix timestamp
};

// ---------------------------------------------------------------------------
// Leaderboard
// ---------------------------------------------------------------------------

export type LeaderboardEntry = {
  rank: number;
  userId: string;
  displayName: string;
  score: number;
  completedAt: string;
};

// ---------------------------------------------------------------------------
// AI Proxy (critical path 🔴)
// ---------------------------------------------------------------------------

/** Shape of requests to /api/ai */
export type AiProxyRequest = {
  /** Which model role to use */
  model: "coder" | "narrator";
  messages: AiMessage[];
  /** Optional — used for context isolation between game sessions */
  sessionId?: string;
};

export type AiMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

/** Shape of responses from /api/ai */
export type AiProxyResponse = {
  content: string;
  model: string;
  usage: {
    inputTokens: number;
    outputTokens: number;
  };
};

// ---------------------------------------------------------------------------
// API error shape (all API routes return this on error)
// ---------------------------------------------------------------------------

export type ApiError = {
  error: string;
  code: string;
};
