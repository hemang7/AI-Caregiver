/**
 * AI pipeline and logic for caregiver assistance.
 *
 * LLM inference (transcript cleaning, clinical structuring, risk analysis)
 * is powered by the IU REALLMS API via lib/ai/reallms.ts.
 *
 * Voice transcription (Whisper) is kept separate via lib/ai/openai.ts and
 * app/api/transcribe/route.ts because REALLMS does not provide a compatible
 * audio transcription endpoint.
 */

// REALLMS client — use for all LLM-related preflight checks and direct access
export {
  getREALLMSClient,
  isREALLMSConfigured,
  getREALLMSModel,
  classifyREALLMSError,
  getREALLMSUserMessage,
  REALLMS_DEFAULT_BASE_URL,
  REALLMS_DEFAULT_MODEL,
} from "./reallms";

// OpenAI client — retained exclusively for Whisper audio transcription
// Do NOT use getOpenAIClient for LLM inference; use getREALLMSClient instead.
export { getOpenAIClient, isOpenAIConfigured } from "./openai";

// Prompt library — unchanged
export {
  SYSTEM_PROMPT,
  CAREGIVER_GREETING,
  TRANSCRIPT_CLEANER,
  CLINICAL_STRUCTURER,
  RISK_ANALYZER,
  FRIENDLY_SUMMARY,
  ANALYSIS_SYSTEM_PROMPT,
} from "./prompts";

// Pipeline — now powered by REALLMS
export {
  analyzeCaregiverTranscript,
  cleanTranscript,
  structureVisitData,
  analyzeRisks,
  PipelineError,
  type PipelineResult,
  type StructuredVisitData,
  type RiskAnalysis,
  type RiskFlag,
} from "./pipeline";
