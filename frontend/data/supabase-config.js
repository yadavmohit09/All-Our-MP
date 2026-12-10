/**
 * Supabase & Backend Client Configuration for "Apna Madhya Pradesh"
 *
 * NOTE:
 * - `publishableKey` (sb_publishable_...) is safe for public frontend deployment
 *   when paired with Row Level Security (RLS) policies in `backend/supabase/schema.sql`.
 * - NEVER place `SUPABASE_SECRET_KEY` / `service_role` keys inside frontend files.
 * - Optional: Set `BACKEND_API_URL` in Vercel Environment Variables (read at build time via
 *   `scripts/build-vercel-config.js` -> `frontend/data/runtime-env.js`) or set `backendApiUrl`
 *   below to your Render URL so the frontend fetches `/api/config` from Render.
 */
(function () {
  var runtimeEnv = window.MP_RUNTIME_ENV || {};
  window.MP_SUPABASE_CONFIG = Object.assign({
    defaultLanguage: 'en',
    url: 'https://owvjicncfbquxwodyrcy.supabase.co',
    publishableKey: 'sb_publishable_KvKAsxdp_59p0sA05TrYOA_aDI4_pPf',
    backendApiUrl: ''
  }, runtimeEnv);
})();
