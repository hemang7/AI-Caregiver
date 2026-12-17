/**
 * REALLMS client — server-side only.
 *
 * Connects to Indiana University's REALLMS API using the OpenAI-compatible
 * interface. Credentials are read exclusively from environment variables and
 * are never exposed to the browser or included in error messages.
 *
 * Required environment variables:
 *   REALLMS_API_KEY   — Bearer token for authentication (required)
 *   REALLMS_BASE_URL  — API base URL (default: https://reallms.rescloud.iu.edu/direct/v1)
 *   REALLMS_MODEL     — Model name            (default: gpt-oss-120b)
 *
 * Usage:
 *   import { getREALLMSClient, isREALLMSConfigured, getREALLMSModel } from "@/lib/ai/reallms";
 */

import OpenAI from "openai";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const REALLMS_DEFAULT_BASE_URL =
  "https://reallms.rescloud.iu.edu/direct/v1";

export const REALLMS_DEFAULT_MODEL = "gpt-oss-120b";

// ---------------------------------------------------------------------------
// Internal helpers — never log or surface the key
// ---------------------------------------------------------------------------

function getApiKey(): string {
  const key = process.env.REALLMS_API_KEY;
  if (!key || key.trim() === "") {
    throw new Error(
      "REALLMS_API_KEY is not set. Add it to .env.local in the project root, then restart the dev server."
    );
  }
  return key.trim();
}

function getBaseUrl(): string {
  const url = process.env.REALLMS_BASE_URL;
  return (url && url.trim() !== "" ? url : REALLMS_DEFAULT_BASE_URL).trim();
}

// ---------------------------------------------------------------------------
// Public helpers
// ---------------------------------------------------------------------------

/**
 * Returns the configured model name.
 * Falls back to gpt-oss-120b if REALLMS_MODEL is not set.
 */
export function getREALLMSModel(): string {
  const m = process.env.REALLMS_MODEL;
  return (m && m.trim() !== "" ? m : REALLMS_DEFAULT_MODEL).trim();
}

/**
 * Returns true when REALLMS_API_KEY is present in the environment.
 * Use this for graceful degradation / preflight checks.
 */
export function isREALLMSConfigured(): boolean {
  const key = process.env.REALLMS_API_KEY;
  return !!key && key.trim() !== "";
}

// ---------------------------------------------------------------------------
// Singleton client
// ---------------------------------------------------------------------------

let _client: OpenAI | null = null;

/**
 * Returns the singleton REALLMS client.
 *
 * The OpenAI SDK is configured with:
 *   - apiKey   → REALLMS_API_KEY (sent as "Authorization: Bearer <key>")
 *   - baseURL  → REALLMS_BASE_URL (default: https://reallms.rescloud.iu.edu/direct/v1)
 *
 * The REALLMS endpoint is OpenAI-compatible, so the SDK's chat.completions
 * interface works without modification.
 *
 * @throws Error when REALLMS_API_KEY is not configured.
 */
export function getREALLMSClient(): OpenAI {
  if (_client) return _client;

  _client = new OpenAI({
    apiKey: getApiKey(),
    baseURL: getBaseUrl(),
  });

  return _client;
}

// ---------------------------------------------------------------------------
// Error classification helpers
// ---------------------------------------------------------------------------

export type REALLMSErrorKind =
  | "missing_key"
  | "auth"
  | "rate_limit"
  | "server_error"
  | "network"
  | "empty_response"
  | "unknown";

/**
 * Classifies an error thrown by the REALLMS client into a user-safe kind.
 * Never includes the API key or sensitive internals.
 */
export function classifyREALLMSError(err: unknown): REALLMSErrorKind {
  if (err instanceof Error) {
    const msg = err.message;

    if (msg.includes("REALLMS_API_KEY")) return "missing_key";

    // OpenAI SDK surfaces HTTP status via APIError.status
    const status = (err as { status?: number }).status;
    if (status === 401 || status === 403) return "auth";
    if (status === 429) return "rate_limit";
    if (status !== undefined && status >= 500) return "server_error";

    if (
      msg.includes("fetch failed") ||
      msg.includes("network") ||
      msg.includes("ECONNREFUSED") ||
      msg.includes("ETIMEDOUT") ||
      msg.includes("UND_ERR")
    )
      return "network";
  }

  return "unknown";
}

/**
 * Returns a user-friendly, non-sensitive error message for a given kind.
 */
export function getREALLMSUserMessage(kind: REALLMSErrorKind): string {
  switch (kind) {
    case "missing_key":
      return "The AI service is not configured. Please contact the administrator.";
    case "auth":
      return "AI service authentication failed. Please contact the administrator.";
    case "rate_limit":
      return "The AI service is temporarily busy. Please wait a moment and try again.";
    case "server_error":
      return "The AI service returned an error. Please try again shortly.";
    case "network":
      return "Could not reach the AI service. Check your network connection and try again.";
    case "empty_response":
      return "The AI service returned an empty response. Please try again.";
    default:
      return "An unexpected error occurred. Please try again.";
  }
}
