/**
 * POST /api/analyze
 *
 * AI Caregiver Co-Pilot backend route.
 * Pipeline: Clean → Structure → Risk Analysis
 *
 * Powered by IU REALLMS API (gpt-oss-120b).
 * Server-only. REALLMS credentials never reach the browser.
 */

import { NextRequest, NextResponse } from "next/server";
import { analyzeCaregiverTranscript, PipelineError } from "@/lib/ai/pipeline";
import {
  isREALLMSConfigured,
  classifyREALLMSError,
  getREALLMSUserMessage,
} from "@/lib/ai/reallms";

interface AnalyzeRequestBody {
  transcript: string;
}

export async function POST(request: NextRequest) {
  const start = Date.now();
  console.log("[api/analyze] Request received");

  try {
    // Preflight: ensure REALLMS is configured before accepting work
    if (!isREALLMSConfigured()) {
      console.warn("[api/analyze] REALLMS not configured — REALLMS_API_KEY missing");

      return NextResponse.json(
        {
          error: "Service unavailable",
          message:
            "AI service is not configured. Add REALLMS_API_KEY to .env.local, then restart the dev server.",
        },
        { status: 503 }
      );
    }

    // Parse request body safely
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          error: "Invalid request",
          message: "Request body must be valid JSON.",
        },
        { status: 400 }
      );
    }

    if (!body || typeof body !== "object") {
      return NextResponse.json(
        {
          error: "Invalid request",
          message: "Request body must be a JSON object.",
        },
        { status: 400 }
      );
    }

    const { transcript } = body as AnalyzeRequestBody;

    // Validate transcript
    if (typeof transcript !== "string") {
      return NextResponse.json(
        {
          error: "Invalid request",
          message: "Expected { transcript: string }.",
        },
        { status: 400 }
      );
    }

    const trimmed = transcript.trim();

    if (!trimmed) {
      return NextResponse.json(
        {
          error: "Invalid request",
          message: "'transcript' cannot be empty.",
        },
        { status: 400 }
      );
    }

    console.log("[api/analyze] Running AI pipeline via REALLMS...");

    // Run AI pipeline (REALLMS-powered)
    const result = await analyzeCaregiverTranscript(trimmed);

    const duration = Date.now() - start;
    console.log(`[api/analyze] Success in ${duration}ms`);

    // Return full structured result
    return NextResponse.json(result);
  } catch (error) {
    const duration = Date.now() - start;

    // Structured pipeline errors
    if (error instanceof PipelineError) {
      console.error(
        `[api/analyze] Pipeline error at step "${error.step}" (${duration}ms):`,
        error.message
      );

      // Classify the underlying cause for a user-safe message
      const kind = classifyREALLMSError(error.cause ?? error);
      const userMessage =
        kind === "unknown" ? error.message : getREALLMSUserMessage(kind);

      // Map REALLMS HTTP errors to appropriate HTTP status codes
      const status =
        kind === "auth"
          ? 503
          : kind === "rate_limit"
          ? 429
          : kind === "missing_key"
          ? 503
          : 500;

      return NextResponse.json(
        {
          error: "Pipeline error",
          message: userMessage,
          step: error.step,
        },
        { status }
      );
    }

    // Missing REALLMS key surfaced directly
    if (
      error instanceof Error &&
      error.message.includes("REALLMS_API_KEY")
    ) {
      console.error("[api/analyze] Missing REALLMS API key");

      return NextResponse.json(
        {
          error: "Configuration error",
          message: "AI service is not configured. Please contact the administrator.",
        },
        { status: 503 }
      );
    }

    // REALLMS HTTP errors surfaced directly (e.g. from OpenAI SDK APIError)
    const kind = classifyREALLMSError(error);
    if (kind !== "unknown") {
      console.error(
        `[api/analyze] REALLMS error (${kind}, ${duration}ms):`,
        (error as Error)?.message ?? error
      );

      const status =
        kind === "auth" ? 503 : kind === "rate_limit" ? 429 : 500;

      return NextResponse.json(
        {
          error: "AI service error",
          message: getREALLMSUserMessage(kind),
        },
        { status }
      );
    }

    // Unknown errors — do not expose internals
    console.error(
      `[api/analyze] Unexpected error (${duration}ms):`,
      error
    );

    return NextResponse.json(
      {
        error: "Internal server error",
        message: "An unexpected error occurred. Please try again.",
      },
      { status: 500 }
    );
  }
}
