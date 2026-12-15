# ResumePulse AI — Canada-Wide Job Intelligence & Application Portal

A production-ready, **Canada-only** technology job discovery, AI resume matching, and application tracking platform built with **Next.js 14 (App Router)**, **TypeScript**, **Tailwind CSS**, and **Prisma ORM (PostgreSQL / Neon Serverless)**.

---

## Key Capabilities

1. **Canada-Only Job Discovery Engine**
   - Covers all **13 Canadian provinces and territories** (`ON`, `BC`, `AB`, `QC`, `MB`, `SK`, `NS`, `NB`, `NL`, `PE`, `YT`, `NT`, `NU`), major & regional Canadian cities, and explicitly Canada-eligible remote postings.
   - Multi-source connectors with transparent status (`CONNECTED`, `AWAITING_CONFIG`, `RATE_LIMITED`, `UNAVAILABLE`, `ERROR`):
     - **Government of Canada Job Bank** (respects `robots.txt` `Crawl-delay: 5s`)
     - **Ashby ATS Public Boards** (`Wealthsimple`, `Cohere`, `1Password`, `Float`, `Hopper`, `KOHO`, `Lightspeed`)
     - **Greenhouse ATS Public Boards** (`Tailscale`, `Geotab`, `Okta`, `Stripe`, `Instacart`, `GitLab`, `MongoDB`, `Databricks`, `Elastic`, `Coinbase`, `Datadog`, `Anthropic`, `Cloudflare`)
     - **Lever ATS Public Boards** (`Palantir`)
     - **Remotive & RemoteOK Public Feeds** (strictly filtered to Canada-eligible remote roles)
     - **Authorized API Integrations** (`Adzuna Canada`, `Google Jobs Canada via SerpAPI`, `LinkedIn`, `Indeed`) — clearly marked `AWAITING_CONFIG` until keys are added to `.env`.
   - Canonical deduplication (`dedupeHash`), original publication timestamp preservation (`publishedAt`), CAD salary normalization, and automated expired-job cleanup.

2. **Technology Job Categories & Advanced Search**
   - **6 Core Categories**: AI & Machine Learning, Cybersecurity, Cloud Computing & DevOps, Software Development, Data Engineering & Analytics, Networking & IT (admin CRUD supported).
   - **Multi-Filter Search**: Multi-select categories, multi-select experience ranges (15 presets + min/max years), accurate Past 24 Hours / 48h / 3d / 7d / 14d / 30d / 90d / Custom date range based on original `publishedAt`, 13 provinces/territories + city + remote Canada, normalized CAD salary filters, employment/workplace types, sponsorship/clearance/education/size/industry filters, Boolean (`AND`/`OR`/`-`) & synonym search, sorting, and server-side pagination.

3. **Private Multi-Resume Manager & Explainable AI Matching**
   - Upload multiple `.pdf`, `.doc`, and `.docx` resumes with magic-byte validation and user-scoped private storage.
   - Review and edit parsed candidate data without modifying original uploaded files.
   - Explainable `0–100` match scoring across required skills, experience years, education, certifications, and resume recommendation.

4. **Application Tracker, Saved Searches & Real Analytics**
   - Table & Kanban views across all **11 statuses** (`DISCOVERED` through `EXPIRED`), duplicate application detection, timestamped notes, interview/follow-up dates, and CSV export (`/api/applications/export`).
   - Saved Search alerts, notification center, automated scan endpoint (`/api/cron/scan`), and database-backed market analytics.

---

## Neon PostgreSQL & Local Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure `.env`** (see `.env.example`)
   ```env
   DATABASE_URL="postgresql://[USER]:[PASSWORD]@[ENDPOINT].neon.tech/neondb?sslmode=require"
   AUTH_SECRET="your-long-random-session-secret"
   CRON_SECRET="optional-cron-bearer-secret"
   ```
   > **Local Development Fallback**: If `DATABASE_URL` is not yet pointing to a live PostgreSQL instance, the application automatically persists data in `.local-store/db.json` so you can run and test immediately without crashing.

3. **Apply PostgreSQL Migrations to Neon**
   ```bash
   npx prisma generate
   npx prisma migrate deploy
   ```

4. **Run Development Server**
   ```bash
   npm run dev
   ```

---

## Verification Commands

- **Type Check**: `npx tsc --noEmit`
- **Automated Tests (Vitest)**: `npm test`
- **Production Build**: `npm run build`
