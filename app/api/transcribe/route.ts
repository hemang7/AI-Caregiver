/**
 * POST /api/transcribe
 *
 * Transcribes audio using OpenAI Whisper (whisper-1).
 * Accepts multipart form data with an "audio" file.
 *
 * NOTE: Voice transcription intentionally continues to use OpenAI Whisper.
 * The IU REALLMS API does not provide a compatible audio transcription
 * endpoint. Only LLM inference (/api/analyze) has been migrated to REALLMS.
 *
 * Requires: OPENAI_API_KEY (separate from REALLMS_API_KEY).
 * Server-side only.
 */

import { NextRequest, NextResponse } from "next/server";
import { getOpenAIClient, isOpenAIConfigured } from "@/lib/ai/openai";

const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25 MB
const ALLOWED_TYPES = [
  "audio/webm",
  "audio/mp4",
  "audio/mpeg",
  "audio/mpga",
  "audio/wav",
  "audio/m4a",
];

export async function POST(request: NextRequest) {
  try {
    if (!isOpenAIConfigured()) {
      return NextResponse.json(
        {
          error: "Service unavailable",
          message:
            "Voice transcription is not configured. Add OPENAI_API_KEY to .env.local, then restart the dev server.",
        },
        { status: 503 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("audio");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        {
          error: "Invalid request",
          message: "Missing 'audio' file. Send as multipart/form-data.",
        },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        {
          error: "Invalid request",
          message: "Audio file must be under 25 MB.",
        },
        { status: 400 }
      );
    }

    const mimeType = file.type;
    const isAllowed = ALLOWED_TYPES.some(
      (t) => mimeType === t || mimeType.startsWith(t + ";")
    );
    if (!isAllowed) {
      return NextResponse.json(
        {
          error: "Invalid request",
          message: `Unsupported audio format: ${mimeType}. Use webm, mp4, mp3, wav, or m4a.`,
        },
        { status: 400 }
      );
    }

    const client = getOpenAIClient();

    const transcription = await client.audio.transcriptions.create({
      file,
      model: "whisper-1",
      response_format: "text",
    });

    const text = typeof transcription === "string" ? transcription : "";

    return NextResponse.json({ text: text.trim() });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes("OPENAI_API_KEY")) {
        return NextResponse.json(
          {
            error: "Configuration error",
            message: "Voice transcription is not configured. Please contact the administrator.",
          },
          { status: 503 }
        );
      }

      // Handle Whisper-specific HTTP errors (401/403/429/5xx)
      const status = (error as { status?: number }).status;
      if (status === 401 || status === 403) {
        return NextResponse.json(
          {
            error: "Transcription error",
            message: "Transcription service authentication failed. Please contact the administrator.",
          },
          { status: 503 }
        );
      }
      if (status === 429) {
        return NextResponse.json(
          {
            error: "Transcription error",
            message: "Transcription service is temporarily busy. Please try again shortly.",
          },
          { status: 429 }
        );
      }
    }

    console.error("[api/transcribe] Error:", (error as Error)?.message ?? error);

    return NextResponse.json(
      {
        error: "Transcription failed",
        message: "Could not transcribe audio. Please try again.",
      },
      { status: 500 }
    );
  }
}
