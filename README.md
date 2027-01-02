# SafeStart AI

**Team 95 · ATF AI Challenge**  
A mobile-first digital **Take Five** and **Task Risk Assessment** web application for **Ghana Manganese Company Limited (GMC)** — Nsuta open-pit operations.

SafeStart AI combines a deterministic **5×5 Risk Matrix** (grounded in Ghana's **L.I. 2182 (2012)** and **ISO 45001:2018** Clauses 6.1.2 & 8.1.2) with multimodal Gemini AI assistance so hazard scoring and **Stop-Work** escalation work reliably even offline or if the AI API fails.

> **Advisory Notice:** SafeStart AI supports—and never replaces—physical site inspection, crew judgement, or supervisor approval. All AI-detected hazards require human confirmation (**Confirm / Reject**).

---

## Core Workflows

1. **Guided Digital Take Five** (`/take-five/new`): Select department, crew lead, shift, GMC location (*Pit Bench, Haul Road, Workshop, Crusher Area, Maintenance Bay*), task, and equipment, answer explicit `Yes / No / Skipped` hazard prompts (persisted for audit), and attach a work-area photo.
2. **Photo Hazard Scan**: Upload or capture a site photo (auto-compressed for mobile storage) to surface visible concerns (*poor housekeeping, missing guards, damaged cables, inadequate barricading, missing PPE*). Every finding starts pending until a human confirms or rejects it.
3. **5×5 Risk Matrix, Controls & Toolbox Briefing** (`/assessments/:id`): Deterministic **Likelihood × Severity** scoring (`1–4` Low, `5–9` Medium, `10–16` High, `17–25` Critical). Confirmed `High` or `Critical` hazards automatically trigger a red **Stop-Work Alert**. Includes **Hierarchy of Controls** (`Eliminate → Substitute → Engineer → Admin → PPE`), a 2-minute **Toolbox Talk**, **Regenerate from Confirmed**, Stop-Work acknowledgement, supervisor approval confirmation, and signed PDF export.
4. **Tracking, Archive & Personal Lists** (`/`, `/reports`, `/lists`): Live KPI dashboard, hazard distribution chart, searchable/filterable archive, CSV import + sample CSV download, per-report PDF export, and private Supabase-backed personal task lists.

---

## Where We Currently Are

**Completed**
- **Foundation & Branding:** React 19 + TypeScript + Vite 8 + Tailwind CSS v4 with GMC brand palette (`#222222`, `#FFFFFF`, `#000000`, `#00386D`), transparent optimized logos (`public/sslogo.png` & `public/sslogo-dark.png`), **Light / Dark Mode** toggle with zero-flash persistence, and route/export code-splitting.
- **Auth, Profile & Personal Workspace (Supabase):** Email/password auth with protected routes, clickable first-name **Profile Popup** (saved to `auth.users` metadata), private RLS-protected **My Lists** (`/lists`), and custom departments/locations/hazard prompts (`supabase/migrations/202612280001..0003.sql`, plus hardening migration `202701020001_rls_and_integrity_hardening.sql`).
- **Deterministic Engine & Persistence:** Fixed 5×5 risk matrix (`src/data/riskMatrixRules.ts`), GMC hazard library (`src/data/hazardLibrary.ts`), 5 Nsuta seed scenarios (`src/data/sampleAssessments.ts`), collision-free reference codes, per-user `localStorage` persistence with photo compression, and persisted `Yes / No / Skipped` prompt audit trail.
- **Live AI, PDF & CSV Integration (Phase 3):**
  - `@google/genai` (`gemini-2.5-flash`) multimodal photo hazard scan and L.I. 2182 / ISO 45001 grounded Controls & Toolbox Talk generator with automatic `try/catch` fallback to `hazardLibrary.ts`.
  - Branded multi-page **Signed Take Five PDF** export via `jspdf` (`src/utils/pdfExport.ts`).
  - Historical **CSV import & sample CSV download** via `papaparse` (`src/utils/csvParser.ts`) with deterministic per-row 5×5 scoring.
- **Hardening & QA:** Clean `npm run build` and `npm run lint` (0 errors, 0 warnings), Stop-Work acknowledgement + approval confirmation dialog, open-redirect guard, and mobile safe-area sticky footer.

**Next Up**
- Run `supabase/migrations/202701020001_rls_and_integrity_hardening.sql` in the Supabase SQL Editor.
- End-to-end mobile scenario testing (hauling-road tyre change → Stop-Work → Regenerate → Approve → PDF), Netlify deployment, and backup demo video.
- Optional Phase 5 follow-ups: sync Take Five assessments to Supabase Postgres and define supervisor/department roles.

---

## Tightened Milestones (Fits Comfortably Inside 90 Days)

| Target Date | Milestone & Key Deliverables | Status |
| --- | --- | --- |
| **15 Jan 2027** | Complete hazard library, fixed 5×5 risk matrix, responsive frontend layout, and sample task scenarios. | Complete |
| **05 Feb 2027** | Integrate guided Take Five, Gemini photo hazard scan, Controls & Toolbox Talk generator, and `localStorage` persistence. | Complete |
| **26 Feb 2027** | Add supervisor approval flow, signed PDF report export, CSV upload, and run structured scenario/usability testing. | In Progress *(features built; structured testing next)* |
| **18 Mar 2027** | Fix bugs from testing, add API fallbacks, deploy final live build on Netlify, and record backup demo video. | In Progress *(API fallbacks done; deploy & video next)* |

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router DOM v7
- **Backend / Auth:** Supabase Auth & PostgreSQL (with Row-Level Security)
- **UI & Data:** `lucide-react`, `recharts`, `papaparse`, `jspdf`
- **AI SDK:** `@google/genai` (with deterministic rules fallback)

---

## Local Setup

```bash
npm install
cp .env.example .env   # add VITE_GEMINI_API_KEY and VITE_SUPABASE_* values
npm run dev
```

Build and lint:

```bash
npm run build
npm run lint
```

*Keep `.env` out of Git (already listed in `.gitignore`). For production deployments, restrict `VITE_GEMINI_API_KEY` by HTTP referrer or proxy Gemini calls through a lightweight serverless endpoint.*
