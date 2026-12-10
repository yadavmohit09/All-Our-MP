# Deployment & Service Integration Guide

This guide explains how to configure and connect **Supabase**, **Render**, **Vercel**, and **GitHub** for **Apna Madhya Pradesh** (`yadavmohit09/All-Our-MP`, `main` branch).

```text
  GitHub (`main`)
     ├── Auto-deploy Backend ──▶ Render (`render.yaml` -> `backend/server.js`)
     │                              └── GET /api/config + GET /api/health (CORS)
     └── Auto-deploy Frontend ─▶ Vercel (`vercel.json` -> `scripts/build-vercel-config.js` -> `frontend/`)
                                    └── Fetches /api/config (optional) + connects to Supabase
                                           └── Supabase (Database + RLS + Email Auth)
```

> **Secret Hygiene Rule:** Never commit `.env`, `backend/.env`, `frontend/.env`, or any `SUPABASE_SECRET_KEY` / `service_role` key into GitHub or `frontend/`. Only non-secret `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`) belong in client configuration. `scripts/build-vercel-config.js` explicitly rejects secret keys (`sb_secret_*` / `service_role*`).

---

## 1. Configure Supabase (Database & Authentication)

### A. Run the SQL Schema (Required for Cloud Database & Favorites Sync)
Your Supabase project exposes Email Auth, and needs the SQL schema applied so the tables exist:
1. Open [Supabase Dashboard](https://supabase.com/dashboard) → select your project (`owvjicncfbquxwodyrcy`).
2. Go to **SQL Editor → New Query**.
3. Paste the entire contents of `backend/supabase/schema.sql` and click **Run**.
   - Creates `public.road_reports` (linked to `auth.users(id)` when signed in)
   - Creates `public.feedback_entries` (linked to `auth.users(id)` when signed in)
   - Creates `public.user_favorites` (per-user synced favorites)
   - Enables **Row Level Security (RLS)** on every table with `auth.uid() = user_id` checks.

### B. Configure Supabase Authentication Redirects
1. Go to **Authentication → Providers** → confirm **Email** is enabled.
2. Go to **Authentication → URL Configuration**:
   - **Site URL:** `https://<your-vercel-domain>.vercel.app` (after Vercel deploy)
   - **Redirect URLs:** Add:
     - `http://localhost:3000`
     - `http://127.0.0.1:3000`
     - `https://<your-vercel-domain>.vercel.app`
     - `https://*.vercel.app`

### C. Verify Public API Credentials
In **Project Settings → API / Data API**:
- **Project URL:** `https://owvjicncfbquxwodyrcy.supabase.co`
- **Publishable Key:** `sb_publishable_...`
- Keep any **Secret / service_role** key strictly in Render's private Environment settings (never in frontend code).

---

## 2. Deploy Backend to Render

`render.yaml` defines a Node Web Service running `backend/server.js`.

### Option A: Deploy with Render Blueprint (`render.yaml`)
1. Push your changes to GitHub (`main`).
2. In [Render Dashboard](https://dashboard.render.com/), click **New → Blueprint** and select your repository.
3. Render reads `render.yaml`:
   - **Build Command:** `node --check backend/server.js`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/api/health`
4. Set these environment variables in Render Dashboard → **Environment**:

| Variable | Recommended Value | Purpose |
| :--- | :--- | :--- |
| `NODE_ENV` | `production` | Production server mode (preset in `render.yaml`) |
| `DEFAULT_LANGUAGE` | `en` | Sets `Content-Language: en` and JSON defaults (preset in `render.yaml`) |
| `CORS_ORIGIN` | `https://<your-vercel-domain>.vercel.app,https://*.vercel.app,http://localhost:3000` | Comma-separated origins allowed to call `/api/config` & `/api/health` |
| `SUPABASE_URL` | `https://owvjicncfbquxwodyrcy.supabase.co` | Returned by `/api/config` |
| `SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_KvKAsxdp_59p0sA05TrYOA_aDI4_pPf` | Returned by `/api/config` |
| `SUPABASE_SECRET_KEY` | *(optional / leave blank)* | Server-only key if adding privileged backend endpoints later |

### Verify Render Service
After Render finishes deploying:
- `https://<your-render-service>.onrender.com/api/health` → `{ "status": "ok", "defaultLanguage": "en", "supabaseConfigured": true, ... }`
- `https://<your-render-service>.onrender.com/api/config` → `{ "defaultLanguage": "en", "supabaseUrl": "...", "hasPublishableKey": true }`

---

## 3. Deploy Frontend to Vercel

`vercel.json` sets `"framework": null`, `"buildCommand": "node scripts/build-vercel-config.js"`, and `"outputDirectory": "frontend"`.

### Steps
1. Open [Vercel Dashboard](https://vercel.com/new) and import your GitHub repository (`yadavmohit09/All-Our-MP`).
2. Add the following **Environment Variables** in Vercel Project Settings (only public values; see `frontend/.env.example`):

| Variable | Value | Purpose |
| :--- | :--- | :--- |
| `DEFAULT_LANGUAGE` | `en` | Sets client default language to English |
| `SUPABASE_URL` | `https://owvjicncfbquxwodyrcy.supabase.co` | Public Supabase Project URL |
| `SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_KvKAsxdp_59p0sA05TrYOA_aDI4_pPf` | Public Supabase publishable key |
| `BACKEND_API_URL` | `https://<your-render-service>.onrender.com` | Connects the Vercel frontend to Render `/api/config` |

3. Deploy. During the build, Vercel executes `node scripts/build-vercel-config.js`, generating `frontend/data/runtime-env.js` and merging those values into `window.MP_SUPABASE_CONFIG`.
4. After deployment:
   - Copy your Vercel URL (e.g. `https://all-our-mp.vercel.app`).
   - Add it to Render's `CORS_ORIGIN` environment variable.
   - Add it to Supabase **Authentication → URL Configuration → Site URL & Redirect URLs**.

---

## 4. Connect GitHub Source Control, CI & Pull Requests

### Before Committing & Pushing
Verify secrets stay ignored locally:

```bash
git check-ignore -v backend/.env frontend/.env .env
npm test
```

Push to GitHub (`main` or a feature branch for Pull Requests):

```bash
git add -A
git commit -m "Set English default and configure Supabase Auth, Vercel, Render, and GitHub CI"
git push origin main
```

### Pull Requests & CI Automation
- **CI Workflow (`.github/workflows/ci.yml`):** Triggers on every push and pull request targeting `main`:
  1. Syntax-checks all `.js` files in `frontend/`, `backend/`, `scripts/`, and `tests/`.
  2. Runs `node scripts/build-vercel-config.js --check`.
  3. Executes `npm test` (`tests/verify.js`) verifying datasets, 55 districts, English default behavior, multi-origin CORS, schema RLS policies, and 19 rendered UI routes.
- **PR Checklist (`.github/PULL_REQUEST_TEMPLATE.md`):** Automatically pre-fills checklists in GitHub Pull Requests.
- **Recommended GitHub Settings (Repository → Settings → Branches):**
  1. Protect the `main` branch.
  2. Require pull requests before merging and require the `verify` CI status check to pass.
