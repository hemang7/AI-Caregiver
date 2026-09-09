# CareGiver AI

A clinical intelligence system that transforms unstructured caregiver voice notes into structured risk assessments, longitudinal patient insights, and EMR-ready documentation.

**Live demo:** [caregiverai.vercel.app](https://caregiverai.vercel.app)

---

## The Problem

Home caregivers observe critical health signals every day: a patient who's dizzier than yesterday, a missed medication, a subtle decline in mobility. Most of these observations get scribbled in free-text notes or mentioned in passing. They're rarely structured, rarely tracked over time, and almost never make it into a clinical record in a useful format.

By the time a nurse or physician reviews the case, the early warning signs have already been buried.

## What CareGiver AI Does

CareGiver AI closes that gap. A caregiver records a voice note or types visit observations, and the system runs them through a multi-stage AI pipeline that:

1. **Cleans the transcript** -- fixes ASR artifacts, normalizes medical terminology, removes filler words while preserving every clinically relevant detail
2. **Structures the data** -- extracts observations, vitals, medication notes, concerns, activities completed, and suggested follow-ups into a consistent JSON schema
3. **Analyzes clinical risks** -- surfaces fall risk, medication issues, mobility decline, and deterioration signals with severity levels and contributing-factor reasoning

The output is a structured patient record with risk flags, trend intelligence across visits, an AI confidence score, and a one-click EMR export formatted for clinical documentation workflows.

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
│                                                  │
│  /api/analyze ──► Multi-Stage LLM Pipeline       │
│    ├── Stage 1: Transcript Cleaning (GPT-4o-mini)│
│    ├── Stage 2: Clinical Structuring (JSON mode) │
│    └── Stage 3: Risk Analysis (JSON mode)        │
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

The pipeline (`lib/ai/pipeline.ts`) chains three LLM calls sequentially, each with a specialized system prompt:

**Stage 1 -- Transcript Cleaning** (`TRANSCRIPT_CLEANER`): Domain-aware normalization of voice-to-text output. Corrects medical homophones ("blood pleasure" → "blood pressure", "mats" → "meds"), removes filler words, standardizes abbreviations. Conservative by design: it preserves meaning and never invents observations.

**Stage 2 -- Clinical Structuring** (`CLINICAL_STRUCTURER`): Converts cleaned text into structured JSON using OpenAI's `json_object` response format. Outputs: visit summary, key observations, activities completed, medication notes, concerns, suggested follow-ups, and a care-level indicator (`stable | watch | attention_needed`). Uses cautious clinical language ("may suggest" over "indicates").

**Stage 3 -- Risk Analysis** (`RISK_ANALYZER`): Takes the structured data as input and identifies clinical risks with severity ratings (`low | medium | high`) and explanatory reasoning. Focuses on fall risk, medication issues, mobility decline, fatigue, and safety hazards. Returns an empty array when no risks are present rather than hallucinating concerns.

All three stages use `gpt-4o-mini` with `temperature: 0.2` for deterministic, reproducible outputs. JSON parsing includes defensive extraction (handles code blocks, partial JSON) and graceful fallbacks.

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

### Key UI Patterns

- **Multi-patient session store**: Patients and their visit histories persist in `sessionStorage` via a React context provider. No backend database, no login required.
- **Voice recorder component**: Full MediaRecorder integration with permission handling, MIME type detection, audio preview/playback, and format validation (webm, mp4, wav, m4a).
- **Patient safety banner**: Color-coded risk indicator (red/yellow/green) with contextual messaging based on risk severity.
- **Visit-over-visit comparison**: The insights page lets you toggle between visits and see what changed (new concerns, worsening signals, improvements).
- **Transcript highlighting**: Risk-relevant keywords in the raw transcript are highlighted to trace AI conclusions back to source evidence.
- **EMR export**: One-click copy with Assessment/Risks/Plan structure using softened clinical language suitable for documentation.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 14 (App Router) |
| Language | TypeScript (strict mode) |
| Styling | Tailwind CSS 3.4 |
| AI / LLM | OpenAI API (GPT-4o-mini, Whisper) |
| Speech-to-Text | OpenAI Whisper via `/api/transcribe` |
| State | React Context + sessionStorage |
| Fonts | Geist Sans / Geist Mono (local) |

No external database. No authentication layer. The app is designed as a privacy-first demo where all patient data lives in the browser session.

---

## Getting Started

### Prerequisites

- Node.js 18+
- An OpenAI API key ([get one here](https://platform.openai.com/api-keys))

### Setup

```bash
git clone https://github.com/hemang7/CareGiver-AI.git
cd CareGiver-AI
npm install
```

Create a `.env.local` file:

```
OPENAI_API_KEY=sk-your-key-here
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
4. Click **Analyze with CareGiver AI** (~3-5 seconds)
5. Explore the insights: risk breakdown, trend analysis, EMR export
6. Record another visit for the same patient to unlock longitudinal trend intelligence

---

## Project Structure

```
├── app/
│   ├── api/
│   │   ├── analyze/route.ts       # AI pipeline endpoint (Clean → Structure → Risk)
│   │   └── transcribe/route.ts    # Whisper speech-to-text endpoint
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
│   │   ├── pipeline.ts            # 3-stage LLM pipeline (core logic)
│   │   ├── prompts.ts             # System prompts for each pipeline stage
│   │   └── openai.ts              # Singleton OpenAI client
│   ├── insights-utils.ts          # Client-side trend analysis & intelligence
│   ├── patient-store.tsx          # Multi-patient session store (Context + sessionStorage)
│   └── utils.ts                   # Shared utilities
└── types/
    └── patient.ts                 # TypeScript interfaces for Patient, Analysis, Risk
```

---

## Design Decisions

**Why a multi-stage pipeline instead of a single prompt?** Each stage has a focused responsibility with its own system prompt, temperature, and output format. This makes outputs more predictable, easier to debug, and allows each stage to be tested or swapped independently. The structuring and risk stages use JSON mode to enforce schema compliance.

**Why client-side trend analysis?** Longitudinal comparisons (visit-over-visit diffs, worsening signals, improvement tracking) are deterministic operations on structured data. Running them client-side eliminates unnecessary API calls and latency. The intelligence layer in `insights-utils.ts` is ~500 lines of pure functions with no side effects.

**Why sessionStorage instead of a database?** This is a demonstration of the AI pipeline and clinical intelligence layer, not a production EHR. Keeping data in the browser session means zero infrastructure, no authentication, and no risk of persisting patient data. A production version would swap this for a proper backend with HIPAA-compliant storage.

**Why cautious clinical language?** Every prompt and export function uses hedged language ("may suggest", "consistent with", "observed" instead of "detected" or "confirms"). The system is designed to support clinical judgment, not replace it. Safety disclaimers appear throughout the UI.

---

## What This Demonstrates

- **Applied LLM engineering**: Multi-stage chained pipeline with structured outputs, defensive JSON parsing, and domain-specific prompt design
- **Full-stack AI product thinking**: From voice input to structured clinical output to exportable documentation, with UX that serves the actual workflow
- **Healthcare AI safety patterns**: Conservative risk analysis, cautious language, provenance tracing (transcript highlighting), confidence scoring, and consistent safety disclaimers
- **Production-quality frontend**: TypeScript strict mode, responsive mobile-first design, accessible components (ARIA labels, focus management, keyboard navigation), dark mode support

---

## Disclaimer

CareGiver AI is a portfolio project and technology demonstration. It is not a medical device, not FDA-cleared, and not intended for clinical use. AI-generated insights should support, not replace, professional clinical judgment.
