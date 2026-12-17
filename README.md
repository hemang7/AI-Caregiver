# CareGiver AI

A clinical intelligence system that transforms unstructured caregiver voice notes into structured risk assessments, longitudinal patient insights, and EMR-ready documentation.

**Live demo:** [caregiverai.vercel.app](https://caregiverai.vercel.app)

---

## The Problem

Home caregivers observe critical health signals every day: a patient who's dizzier than yesterday, a missed medication, a subtle decline in mobility. Most of these observations get scribbled in free-text notes or mentioned in passing. They're rarely structured, rarely tracked over time, and almost never make it into a clinical record in a useful format.

By the time a nurse or physician reviews the case, the early warning signs have already been buried.

## What CareGiver AI Does

CareGiver AI closes that gap. A caregiver records a voice note or types visit observations, and the system runs them through a multi-stage AI pipeline that:

1. **Cleans the transcript** — fixes ASR artifacts, normalizes medical terminology, removes filler words while preserving every clinically relevant detail
2. **Structures the data** — extracts observations, vitals, medication notes, concerns, activities completed, and suggested follow-ups into a consistent JSON schema
3. **Analyzes clinical risks** — surfaces fall risk, medication issues, mobility decline, and deterioration signals with severity levels and contributing-factor reasoning

The output is a structured patient record with risk flags, trend intelligence across visits, an AI confidence score, and a one-click EMR export formatted for clinical documentation workflows.

---

## AI Provider Configuration

### LLM Inference — IU REALLMS

All language model inference (transcript cleaning, clinical structuring, risk analysis) is powered by **Indiana University's REALLMS API**.

| Variable | Default | Description |
|---|---|---|
| `REALLMS_API_KEY` | *(required)* | Bearer token for authentication |
| `REALLMS_BASE_URL` | `https://reallms.rescloud.iu.edu/direct/v1` | REALLMS API base URL |
| `REALLMS_MODEL` | `gpt-oss-120b` | Model used for all LLM calls |

**Obtaining the API key:** Contact Indiana University's research computing team or your REALLMS account administrator to obtain a Bearer token.

The REALLMS API is OpenAI-compatible. The application communicates with it via the OpenAI SDK configured with the REALLMS base URL and Bearer token. All three pipeline stages (transcript cleaning, clinical structuring, risk analysis) route through the centralized client in `lib/ai/reallms.ts`.

REALLMS credentials are **server-side only** — they are accessed exclusively in Next.js API routes (`app/api/analyze/route.ts`) and never bundled into the browser.

### Voice Transcription — OpenAI Whisper

Voice transcription continues to use **OpenAI Whisper** (`whisper-1`) because REALLMS does not provide a compatible audio transcription endpoint.

| Variable | Description |
|---|---|
| `OPENAI_API_KEY` | OpenAI API key for Whisper transcription only |

If you do not use voice recording, `OPENAI_API_KEY` is optional. All LLM inference functionality works with REALLMS alone.

---

## Architecture

```
Voice/Text Input
      │
      ▼
┌─────────────────────────────────────────────────┐
│              Next.js API Routes                  │
│                                                  │
│  /api/transcribe ──► OpenAI Whisper (STT)        │
│                      (OPENAI_API_KEY)            │
│                                                  │
│  /api/analyze ──► Multi-Stage LLM Pipeline       │
│    ├── Stage 1: Transcript Cleaning              │
│    ├── Stage 2: Clinical Structuring (JSON)      │  ← IU REALLMS
│    └── Stage 3: Risk Analysis (JSON)             │     gpt-oss-120b
│                                                  │
└─────────────────────────────────────────────────┘
      │
      ▼
┌─────────────────────────────────────────────────┐
│           Client-Side Intelligence               │
│                                                  │
│  • Longitudinal trend analysis across visits     │
│  • AI confidence scoring                         │
│  • Escalation logic & suggested next steps       │
│  • EMR export generation                         │
│  • Risk severity sorting & contributing signals  │
│  • Patient safety banners                        │
│                                                  │
└─────────────────────────────────────────────────┘
      │
      ▼
   Dashboard / Insights / Patient Timeline / EMR Export
```

### AI Pipeline Detail

The pipeline (`lib/ai/pipeline.ts`) chains three LLM calls sequentially through the **IU REALLMS API**, each with a specialized system prompt:

**Stage 1 — Transcript Cleaning** (`TRANSCRIPT_CLEANER`): Domain-aware normalization of voice-to-text output. Corrects medical homophones ("blood pleasure" → "blood pressure", "mats" → "meds"), removes filler words, standardizes abbreviations. Conservative by design: it preserves meaning and never invents observations.

**Stage 2 — Clinical Structuring** (`CLINICAL_STRUCTURER`): Converts cleaned text into structured JSON. Outputs: visit summary, key observations, activities completed, medication notes, concerns, suggested follow-ups, and a care-level indicator (`stable | watch | attention_needed`). Uses cautious clinical language ("may suggest" over "indicates").

**Stage 3 — Risk Analysis** (`RISK_ANALYZER`): Takes the structured data as input and identifies clinical risks with severity ratings (`low | medium | high`) and explanatory reasoning. Focuses on fall risk, medication issues, mobility decline, fatigue, and safety hazards.

All three stages use `temperature: 0.2` for deterministic, reproducible outputs. JSON parsing includes defensive extraction (handles code blocks, partial JSON) and graceful fallbacks.

The centralized REALLMS client lives in `lib/ai/reallms.ts` and is used by all pipeline stages. No pipeline code initializes its own client.

### Client-Side Intelligence

The insights layer (`lib/insights-utils.ts`) runs entirely client-side with no additional API calls:

- **Trend analysis**: Compares current and previous visits to detect new findings, worsening signals, and improvements
- **AI confidence scoring**: Heuristic based on transcript length, structured data completeness, and risk signal count
- **Escalation logic**: Generates context-aware next steps (e.g., "Consider notifying supervising nurse today" for high-severity risks)
- **EMR export**: Formats Assessment/Clinical Risks/Plan in a clipboard-ready format with softened clinical language
- **Risk keyword highlighting**: Highlights terms like "dizzy", "fall", "confusion" in the original transcript to show evidence provenance

---

## Pages & Features

| Route | What it does |
|---|---|
| `/` | Landing page with live output previews showing real AI output examples |
| `/record` | Dual-mode input (voice recording via MediaRecorder API + text/paste) with demo transcript |
| `/dashboard` | Patient overview: AI snapshot, trend chips, safety banner, visit metrics, recent visit list |
| `/insights` | Full analysis view: AI verdict card, recommended next steps, trend intelligence with change counters, risk breakdown accordion with contributing signals, evidence section, EMR export |
| `/ai-insights` | Grouped insight cards (observations, reminders, recommendations) |
| `/patients/[id]` | Care timeline with visit-over-visit trend indicators and severity badges |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 14 (App Router) |
| Language | TypeScript (strict mode) |
| Styling | Tailwind CSS 3.4 |
| LLM / AI | IU REALLMS API (gpt-oss-120b) |
| Speech-to-Text | OpenAI Whisper via `/api/transcribe` |
| State | React Context + sessionStorage |
| Fonts | Geist Sans / Geist Mono (local) |

No external database. No authentication layer. The app is designed as a privacy-first demo where all patient data lives in the browser session.

---

## Getting Started

### Prerequisites

- Node.js 18+
- An IU REALLMS API key (required for AI analysis)
- An OpenAI API key (optional — only needed for voice transcription)

### Setup

```bash
git clone https://github.com/hemang7/CareGiver-AI.git
cd CareGiver-AI
npm install
```

Create a `.env.local` file (copy from `.env.example`):

```
# IU REALLMS — required for AI analysis
REALLMS_API_KEY=your-reallms-bearer-token
REALLMS_BASE_URL=https://reallms.rescloud.iu.edu/direct/v1
REALLMS_MODEL=gpt-oss-120b

# OpenAI Whisper — optional, only for voice transcription
OPENAI_API_KEY=sk-your-openai-key
```

Run the dev server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Try the Demo Flow

1. Click **Try the Demo** on the homepage
2. Add a patient (name + age) via the dropdown in the header
3. Use the sample transcript or record your own voice note
4. Click **Analyze with CareGiver AI** (~3–5 seconds)
5. Explore the insights: risk breakdown, trend analysis, EMR export
6. Record another visit for the same patient to unlock longitudinal trend intelligence

---

## Project Structure

```
├── app/
│   ├── api/
│   │   ├── analyze/route.ts       # AI pipeline endpoint (REALLMS: Clean → Structure → Risk)
│   │   └── transcribe/route.ts    # Whisper speech-to-text endpoint (OpenAI Whisper)
│   ├── dashboard/page.tsx         # Patient overview + AI snapshot
│   ├── insights/page.tsx          # Full analysis view + EMR export
│   ├── ai-insights/page.tsx       # Grouped insight cards
│   ├── patients/[id]/page.tsx     # Care timeline per patient
│   ├── record/page.tsx            # Voice/text input + analysis trigger
│   └── page.tsx                   # Landing page
├── components/
│   ├── VoiceRecorder.tsx          # MediaRecorder integration
│   ├── PatientPicker.tsx          # Multi-patient selector (portal-based)
│   ├── PatientSafetyBanner.tsx    # Risk-level safety banner
│   ├── PatientContextBar.tsx      # Persistent patient context header
│   └── navbar/                    # Responsive nav with mobile portal menu
├── lib/
│   ├── ai/
│   │   ├── reallms.ts             # Centralized IU REALLMS client (singleton)
│   │   ├── pipeline.ts            # 3-stage LLM pipeline — powered by REALLMS
│   │   ├── prompts.ts             # System prompts for each pipeline stage
│   │   └── openai.ts              # OpenAI client — Whisper transcription only
│   ├── insights-utils.ts          # Client-side trend analysis & intelligence
│   ├── patient-store.tsx          # Multi-patient session store (Context + sessionStorage)
│   └── utils.ts                   # Shared utilities
└── types/
    └── patient.ts                 # TypeScript interfaces for Patient, Analysis, Risk
```

---

## Design Decisions

**Why a multi-stage pipeline instead of a single prompt?** Each stage has a focused responsibility with its own system prompt, temperature, and output format. This makes outputs more predictable, easier to debug, and allows each stage to be tested or swapped independently.

**Why client-side trend analysis?** Longitudinal comparisons (visit-over-visit diffs, worsening signals, improvement tracking) are deterministic operations on structured data. Running them client-side eliminates unnecessary API calls and latency.

**Why sessionStorage instead of a database?** This is a demonstration of the AI pipeline and clinical intelligence layer, not a production EHR. Keeping data in the browser session means zero infrastructure, no authentication, and no risk of persisting patient data.

**Why cautious clinical language?** Every prompt and export function uses hedged language ("may suggest", "consistent with", "observed" instead of "detected" or "confirms"). The system is designed to support clinical judgment, not replace it.

---

## Disclaimer

CareGiver AI is a portfolio project and technology demonstration. It is not a medical device, not FDA-cleared, and not intended for clinical use. AI-generated insights should support, not replace, professional clinical judgment.
