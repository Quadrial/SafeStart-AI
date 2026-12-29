# SafeStart AI

**Team 95 · ATF AI Challenge**

SafeStart AI is a mobile-first Take Five and task risk-assessment application for Ghana Manganese Company Limited (GMC), Nsuta operations. It combines human-reviewed hazard identification, a deterministic 5×5 risk matrix, controls, toolbox talks, and supervisor sign-off.

The app also includes the private **My Lists** workflow: each authenticated user can create and manage named task lists and add, edit, complete/reopen, and delete items. List and item data are stored in Supabase PostgreSQL and protected by Row-Level Security (RLS), so changing a URL or client request does not grant access to another account's records.

> **Safety advisory:** SafeStart AI supports—and never replaces—physical site inspection, crew judgement, or supervisor approval. AI-detected hazards require human confirmation.

## Main workflows

- **Authentication:** Email/password sign-up and sign-in, persistent Supabase Auth sessions, protected application routes, sign-out, and visible validation/authentication errors.
- **My Lists** (`/lists`): Create, rename, and delete private lists; add, edit, complete/reopen, and delete tasks; filter all/open/completed tasks; see open-item counts. Deletes require confirmation.
- **Take Five** (`/take-five/new`): Enter department, crew lead, shift, location, task, and equipment; answer hazard prompts; attach a field photo and notes.
- **Personal context options:** Add account-private departments, locations, and quick hazard prompts in the Take Five wizard. Custom hazards begin as pending 3×3 (Medium) assessments and must be reviewed and adjusted against actual site conditions.
- **Assessment review** (`/assessments/:id`): Review hazards, use the interactive likelihood × severity matrix, apply the hierarchy of controls, read the toolbox talk, and approve/export the assessment.
- **Dashboard and reports** (`/` and `/reports`): View assessment summaries and search/filter the assessment archive.

## Requirements

- Node.js supported by the installed Vite version
- A Supabase project
- Optional Gemini API key for live AI features

## Supabase setup

1. Create a Supabase project.
2. In the Supabase SQL Editor, run the migrations in order: [`supabase/migrations/202612280001_personal_task_lists.sql`](supabase/migrations/202612280001_personal_task_lists.sql), [`supabase/migrations/202612280002_user_context_options.sql`](supabase/migrations/202612280002_user_context_options.sql), and [`supabase/migrations/202612280003_manage_user_context_options.sql`](supabase/migrations/202612280003_manage_user_context_options.sql). The context-options migration defines owner-only RLS for select/insert/update/delete; migration 003 is a repeat-safe upgrade for projects that applied an earlier version of migration 002.
3. In **Project Settings → API**, copy the Project URL and the publishable key (or legacy anon key). Never use a `service_role` key in this browser app.
4. Configure email authentication under **Authentication → Providers**. If email confirmation is enabled, new users must follow the confirmation email before signing in. Set the Supabase Site URL and allowed redirect URLs to your local and deployed app URLs.
5. Copy `.env.example` to `.env` and set the real values:

   ```dotenv
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
   VITE_GEMINI_API_KEY=your_gemini_key
   ```

   If your project provides the legacy anon key instead, use `VITE_SUPABASE_ANON_KEY` in place of `VITE_SUPABASE_PUBLISHABLE_KEY`. The app accepts either name. The Supabase publishable/anon key is intended for client apps; RLS is the security boundary. Do not put database passwords or the Supabase `service_role` key in `VITE_*` variables or commit `.env`.

## Run locally

```bash
npm install
npm run dev
```

In PowerShell, copy the example environment file with:

```powershell
Copy-Item .env.example .env
```

Then open the local Vite URL, create an account, and use **My Lists** to test the list/item workflow.

## Build and lint

```bash
npm run build
npm run lint
```

## Deployment

Deploy the Vite output directory `dist` to Netlify or another static host. Set `VITE_SUPABASE_URL` and either `VITE_SUPABASE_PUBLISHABLE_KEY` or `VITE_SUPABASE_ANON_KEY` in the host's environment settings before building; Vite embeds these values at build time, so rebuild/redeploy after changing them. If either required setting is missing, the auth page explains why sign-in and account creation are unavailable. Add the deployed site URL to Supabase's allowed redirect URLs. `public/_redirects` includes the Netlify SPA fallback so direct route refreshes reach the React app.

## Data and security notes

- Supabase Auth manages password storage and session tokens; this app never stores or hashes user passwords itself.
- `task_lists.owner_id` and `task_items.owner_id` default to the active authenticated user. RLS policies enforce ownership on every database operation.
- `user_context_options.user_id` defaults to the active authenticated user; RLS restricts custom departments, locations, and hazard prompts to that account.
- The app uses the Supabase client only with the public publishable/anon key. No service-role credentials are required or exposed.
- New Take Five assessment records and wizard drafts still use browser `localStorage`, namespaced by the active signed-in user; they are not yet multi-device or server-synced and should not be treated as secure server records. Pre-authentication records in the old unscoped browser keys are not automatically imported into an account. The Supabase-backed **My Lists** data is multi-device and account-isolated.
- Supervisory/department-wide access to assessments requires a future role and department policy design; current list policies intentionally grant only per-account access.

## Technology

React 19 · TypeScript · Vite · Tailwind CSS · React Router · Supabase Auth/PostgreSQL · `@google/genai` · `lucide-react` · Recharts · PapaParse · jsPDF
