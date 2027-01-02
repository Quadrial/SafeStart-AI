# SafeStart AI — Master Build To-Do (React + Vite + Tailwind + React Router)

You are helping me build **SafeStart AI**, a digital Take Five and Task Risk Assessment assistant for **Ghana Manganese Company Limited (GMC)**.
My project is already initialized with **React, Vite, Tailwind CSS, and `react-router-dom`**, and I have already verified/installed: `@google/genai`, `lucide-react`, `recharts`, `papaparse`, and `jspdf`.

## Core Rules
- Use `@google/genai` (not the deprecated `@google/generative-ai` package).
- Keep API keys secure (use `.env` with `VITE_GEMINI_API_KEY` for local prototyping, and ensure `.env` is in `.gitignore`).
- Do NOT break existing Vite, Tailwind, or React Router configurations.
- Build mobile-first with large buttons, clear icons, and simple English for fast use during toolbox meetings and shift handovers.
- Always pair deterministic **5×5 Risk Matrix** rules in code with Gemini AI outputs so scoring and Stop-Work escalation work even if the API fails.
- Require human confirmation (Confirm/Reject) for every AI-detected hazard and display a clear Advisory Notice that AI supports—not replaces—physical inspection and supervisor judgement.

---

## Phase 1: Dependencies & Project Foundation
- [x] Verify/install `@google/genai`, `lucide-react`, `recharts`, `papaparse`, and `jspdf`.
- [x] Create `.env.example` with `VITE_GEMINI_API_KEY=your_key_here` and confirm `.env` is in `.gitignore`.
- [x] Organize `src/` into:
  - `src/components/` (`Layout.tsx`, `RiskBadge.tsx`, `RiskMatrix.tsx`, `HazardCard.tsx`, `AdvisoryBanner.tsx`)
  - `src/pages/` (`Dashboard.tsx`, `NewTakeFive.tsx`, `AssessmentDetail.tsx`, `Reports.tsx`)
  - `src/data/` (`hazardLibrary.ts` — GMC open-pit tasks & L.I. 2182 rules; `riskMatrixRules.ts` — 5×5 scoring; `sampleAssessments.ts` — mock data)
  - `src/services/` (`geminiService.ts` — multimodal photo hazard scan + Hierarchy of Controls / Toolbox Talk generator)
  - `src/utils/` (`storage.ts` — `localStorage` helpers; `imageUtils.ts` — photo compression; `csvParser.ts` — `papaparse`; `pdfExport.ts` — `jspdf`)
- [x] Configure `react-router-dom` routes for `/`, `/take-five/new`, `/assessments/:id`, and `/reports`.

## Phase 2: Build the Responsive Frontend (UI First)
- [x] Build `Layout.tsx`: desktop left sidebar, mobile sticky header + fixed bottom nav bar, and persistent `AdvisoryBanner`.
- [x] Build `Dashboard.tsx` (`/`): KPI cards (*Total Assessments*, *Open High/Critical Risks*, *Pending Approval*, *Avg. Completion Time*), `recharts` hazard distribution chart, **+ Start New Take Five** CTA, and recent assessments list.
- [x] Build `NewTakeFive.tsx` (`/take-five/new`): 3-step wizard:
  1. **Context:** Department, Location (*Pit Bench, Haul Road, Workshop, Crusher Area, Maintenance Bay*), Task, and Equipment.
  2. **Quick Hazard Prompts:** Toggle cards for *Energy Sources, Moving Vehicles, Ground Conditions, Dust, Noise, Working at Height, Electrical Work, Nearby People*.
  3. **Photo Upload:** Drag-and-drop / mobile camera upload with instant preview + short notes.
- [x] Build `AssessmentDetail.tsx` (`/assessments/:id`):
  - `HazardCard` list with **Confirm** / **Reject** toggle buttons.
  - Interactive `RiskMatrix.tsx` (5×5 Likelihood × Severity grid).
  - Automatic red **Stop-Work Alert Banner** when any confirmed hazard is `High` or `Critical`.
  - Tabs for **Hierarchy of Controls** (`Eliminate → Substitute → Engineer → Admin → PPE`) and **Toolbox Talk Briefing**.
  - Supervisor Name input + **Approve Assessment** & **Export Signed PDF** buttons.
- [x] Build `Reports.tsx` (`/reports`): searchable history table, risk-level/location filters, CSV upload button, and PDF download action per row.

## Phase 2.5: Proposal-Focused Frontend Polish
The following UI improvements must strengthen SafeStart AI's core safety outcomes: hazard identification, consistent risk assessment, appropriate control selection, and supervisor approval. Do not add features unrelated to the Take Five workflow.

- [x] Add reusable frontend design primitives for page headers, buttons, form fields, status banners, cards, loading states, empty states, and feedback notices.
- [x] Add a compact dashboard operations status panel for the current shift/location context, open high/critical risks, pending supervisor actions, and the Start New Take Five action.
- [x] Improve the New Take Five mobile workflow with a sticky action footer, visible step progress, per-field validation, explicit `Yes / No / Skipped` prompt states, and a clear pre-submit summary.
- [x] Improve hazard review on the assessment page with Confirm/Rejected/Pending progress, hazard-status filtering, clear AI/manual source labels, and restrained success feedback.
- [x] Expand the Stop-Work Alert with the highest confirmed score, affected hazard count, required action, critical-hazard shortcut, and supervisor acknowledgement state.
- [x] Strengthen supervisor sign-off with pending-hazard visibility, a clear approval confirmation step, approval timestamp, and signed/approved status in reports.
- [x] Add practical loading, success, error, and empty states for photo scanning, AI fallback, PDF export, CSV import, dashboard charts, and hazard results.
- [x] Preserve the existing 3-minute mobile Take Five flow and keep all additions readable and usable on narrow screens.
- [x] Run final responsive visual QA after each UI change, including the haul-road tyre-change scenario and the critical-risk stop-work workflow.

## Phase 3: Add Functionalities & AI Integration
- [x] Implement deterministic `riskMatrixRules.ts` (`likelihood × severity`: `1–4` Low, `5–9` Medium, `10–16` High, `17–25` Critical) and block blank-form submissions in `NewTakeFive.tsx`.
- [x] Wire `storage.ts` (`localStorage`) and seed `sampleAssessments.ts` on first load so Dashboard KPIs and `/reports` update live.
- [x] Wire `geminiService.ts` **Photo Hazard Scan**: convert uploaded image to Base64, send with task/location context via `@google/genai`, and return structured JSON (`title`, `category`, `suggestedLikelihood`, `suggestedSeverity`, `reason`).
- [x] Wire `geminiService.ts` **Controls & Toolbox Talk Generator**: ground system prompt in Ghana Minerals & Mining Regulations (**L.I. 2182**), **ISO 45001**, and **Hierarchy of Controls**; add `try/catch` fallback to `hazardLibrary.ts` if the API key is missing or rate-limited.
- [x] Wire `pdfExport.ts` (`jspdf`) to generate a signed Take Five PDF report and `csvParser.ts` (`papaparse`) to import historical inspection CSVs on `/reports`.

## Phase 4: Demo Prep & Deployment
- [ ] Test the full **tyre changing near a haul road** scenario end-to-end on mobile (confirm hazards → Stop-Work flag → Toolbox Talk → Supervisor Approve → PDF export).
- [ ] Push to GitHub and deploy live on **Netlify** with `VITE_GEMINI_API_KEY` set in Environment Variables.

## Phase 5: Server-Side Persistence & Authentication
- [x] **Authentication & Sessions:** Add Supabase email/password sign-up, login, persistent sessions, logout, protected application routes, and clear validation/authentication errors.
- [x] **Server-Side Task Lists:** Store named personal task lists and their items in Supabase PostgreSQL so users can access their lists across devices.
- [x] **Strict Personal Data Isolation:** Enable Supabase RLS policies for list and item reads/writes/deletes, validating item ownership through its parent list.
- [x] **List and Item Management:** Support list create/rename/delete and item add/edit/complete/reopen/delete, confirmation before deletion, filters, and open-item counts.
- [x] **Personal Take Five Options:** Allow authenticated users to add, edit, and delete private departments, locations, and quick hazard prompts, protected by Supabase RLS. Custom prompt hazards start pending at 3×3 and require human review against the task's actual conditions.
- [x] **Safety Assessment Sync:** Migrate Take Five assessments and AI prompt/reply logs from `localStorage` to account-owned Supabase PostgreSQL (`take_five_assessments` & `ai_prompt_logs`) and remove demo seeding.
- [ ] **Department Roles & Access:** Define and enforce supervisor/H&S department-level access to assessments. Until role policies exist, assessment access remains personal/local and no cross-user supervisor access is granted.