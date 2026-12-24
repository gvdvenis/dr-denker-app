---
name: stats
description: Open the local stats board for the app (how many people use it, limits, countries, features used). Use when the user asks for stats, usage, users, visitors, sign-ups, or whether a limit is close.
---

Run `npm run stats` in the repo root (needs Bun on PATH: `~/.local/share/mise/installs/bun/latest/bin`). It queries Supabase and Brevo, writes `stats/index.html` and opens it in the browser. No other steps: the numbers are on the page, do not summarise them unless asked.

If it fails: `secrets.local` must hold `SUPABASE_DB_PASSWORD` and `BREVO_API_KEY`. Supabase request counts use the Supabase CLI login (`~/.supabase/access-token`) or `SUPABASE_ACCESS_TOKEN` in secrets.local; the script asks for one when run in a terminal and finds neither. Free-plan limits are the `LIMITS` constant in `scripts/stats.ts`.
