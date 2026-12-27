# SafeStart AI

**Team 95 · ATF AI Challenge**  
A mobile-first digital **Take Five** and **Task Risk Assessment** web application for **Ghana Manganese Company Limited (GMC)** — Nsuta open-pit operations.

SafeStart AI combines a deterministic **5×5 Risk Matrix** (grounded in Ghana's **L.I. 2182 (2012)** and **ISO 45001:2018** Clauses 6.1.2 & 8.1.2) with multimodal Gemini AI assistance so hazard scoring and **Stop-Work** escalation work reliably even offline or if the AI API fails.

> **Advisory Notice:** SafeStart AI supports—and never replaces—physical site inspection, crew judgement, or supervisor approval. All AI-detected hazards require human confirmation (**Confirm / Reject**).

---

## Core Workflows

1. **Guided Digital Take Five** (`/take-five/new`): Select department, crew lead, shift, GMC location (*Pit Bench, Haul Road, Workshop, Crusher Area, Maintenance Bay*), task, and equipment, then answer quick hazard prompts and attach a work-area photo.
2. **Photo Hazard Scan**: Upload or capture a site photo (auto-compressed for mobile storage) to surface visible concerns (*poor housekeeping, missing guards, damaged cables, inadequate barricading, missing PPE*). Every finding starts pending until a human confirms or rejects it.
3. **5×5 Risk Matrix, Controls & Toolbox Briefing** (`/assessments/:id`): Deterministic **Likelihood × Severity** scoring (`1–4` Low, `5–9` Medium, `10–16` High, `17–25` Critical). Confirmed `High` or `Critical` hazards automatically trigger a red **Stop-Work Alert**. Includes **Hierarchy of Controls** (`Eliminate → Substitute → Engineer → Admin → PPE`), a 2-minute **Toolbox Talk**, supervisor approval, and PDF export.
4. **Tracking & Archive** (`/` & `/reports`): Live KPI dashboard, hazard distribution chart, searchable/filterable archive, CSV import, and per-report PDF download.

---

## Where We Currently Are

**Completed**
- Project foundation, TypeScript setup, Tailwind CSS v4 theme with GMC brand palette (`#222222`, `#FFFFFF`, `#000000`, `#00386D`), and transparent optimized SafeStart logos (`public/sslogo.png` & `public/sslogo-dark.png`).
- Deterministic 5×5 risk scoring engine (`src/data/riskMatrixRules.ts`), GMC open-pit hazard library (`src/data/hazardLibrary.ts`), and 5 seeded Nsuta task scenarios including **rear inner tyre change on a haul road** (`src/data/sampleAssessments.ts`).
- Fully responsive UI across phones (`320px+`), tablets, laptops, and desktops: `Layout` (desktop sidebar + mobile header/bottom nav + persistent `AdvisoryBanner`), `Dashboard` (KPIs + `recharts` chart), 3-step `NewTakeFive` wizard (with camera/drag-and-drop photo compression & draft saving), `AssessmentDetail` (interactive 5×5 matrix, Confirm/Reject cards, Stop-Work banner, Controls & Toolbox Talk tabs, Supervisor sign-off), and `Reports` (cards on mobile, table on desktop, search & filters).
- `localStorage` persistence with automatic first-load seeding and photo quota protection (`src/utils/storage.ts`, `src/utils/imageUtils.ts`).
- Clean production build (`npm run build`) and ESLint check (`npm run lint`) with zero errors.

**Next Up**
- Flag skipped prompts explicitly (`Yes / No / Skipped`) and per-field inline blank validation in `NewTakeFive`.
- Wire live `@google/genai` multimodal photo hazard scanning and L.I. 2182 / ISO 45001 grounded Controls & Toolbox Talk generation in `src/services/geminiService.ts` (with offline fallback to `hazardLibrary.ts`).
- Wire signed Take Five PDF generation via `jspdf` (`src/utils/pdfExport.ts`, embedding `public/sslogo.png`) and historical CSV import via `papaparse` (`src/utils/csvParser.ts`).
- Run end-to-end mobile scenario testing, deploy to Vercel, and record backup demo video.

---

## Tightened Milestones (Fits Comfortably Inside 90 Days)

| Target Date | Milestone & Key Deliverables | Status |
| --- | --- | --- |
| **15 Jan 2027** | Complete hazard library, fixed 5×5 risk matrix, responsive frontend layout, and sample task scenarios. | Complete |
| **05 Feb 2027** | Integrate guided Take Five, Gemini photo hazard scan, Controls & Toolbox Talk generator, and `localStorage` persistence. | In Progress *(guided Take Five & `localStorage` done; live Gemini next)* |
| **26 Feb 2027** | Add supervisor approval flow, signed PDF report export, CSV upload, and run structured scenario/usability testing. | In Progress *(approval UI done; PDF/CSV & testing next)* |
| **18 Mar 2027** | Fix bugs from testing, add API fallbacks, deploy final live build on Vercel, and record backup demo video. | Upcoming |

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router DOM v7
- **UI & Data:** `lucide-react`, `recharts`, `papaparse`, `jspdf`
- **AI SDK:** `@google/genai` (with deterministic rules fallback)

---

## Local Setup

```bash
npm install
cp .env.example .env   # add VITE_GEMINI_API_KEY (optional for fallback mode)
npm run dev
```

Build and lint:

```bash
npm run build
npm run lint
```

*Keep `.env` out of Git (already listed in `.gitignore`). For production deployments, restrict the API key or proxy requests through a lightweight serverless endpoint.*
