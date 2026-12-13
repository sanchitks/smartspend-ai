# SmartSpend AI

An AI-powered personal finance and budgeting assistant: record income and expenses (or describe them in a
sentence), set monthly budgets, see where money goes, and ask plain-language questions about your own records.

Built from the *SmartSpend AI Product Requirements Document v1.0* (20 November 2026).

> SmartSpend AI provides general budgeting assistance, not regulated financial advice. It doesn't connect to
> banks or move money.

**Live:** <https://sanchitks.github.io/smartspend-ai/>. The website is on GitHub Pages, the API on Render
(<https://smartspend-api-x7e4.onrender.com/docs>) and the data in PostgreSQL on Neon. The free API server
sleeps when idle, so the first request after a quiet spell can take up to a minute.

## Quick start (Windows)

```powershell
powershell -ExecutionPolicy Bypass -File start.ps1
```

This installs everything on first run and opens:

- Website: <http://localhost:5173>
- API and its interactive docs: <http://localhost:8000/docs>

Manual start:

```bash
# API
cd backend
uv venv --python 3.13 .venv && uv pip install --python .venv/Scripts/python.exe -r requirements.txt
.venv/Scripts/python -m uvicorn app.main:app --reload --port 8000

# Website (another terminal)
cd frontend
npm install
npm run dev
```

With no configuration it uses SQLite (`backend/smartspend.db`) and the **offline demo AI**, so everything works
without an API key.

### Turning on Claude

Copy `backend/.env.example` to `backend/.env` and set `ANTHROPIC_API_KEY`. With `AI_PROVIDER=auto` (the
default) the app switches to Claude (`ANTHROPIC_MODEL`, default `claude-opus-5-5`) when a key is present.

- **Structured outputs:** every model reply must match a JSON schema and is validated again before use.
- **Low effort:** parsing and intent detection run at low effort; general budgeting answers run at medium.
- **Server-side refusal fallback:** if Claude declines a request, the API retries it on a fallback model
  within the same call. It's switched on with `fallbacks: "default"` and the `server-side-fallback-2026-07-01`
  beta.

## What's built

| PRD area | Status |
|---|---|
| Auth & profile (AUTH-01..05) | Register, login, logout (revokes the session), token refresh, profile, currency and timezone, account deletion |
| Transactions (TXN-01..07) | Create, edit and delete; filters, search, sort and pagination; future dates flagged; CSV export; CSV import with a preview that reports every invalid row |
| Categories (§6.3) | PRD default categories, plus custom categories |
| Budgets (BUD-01..06) | Monthly total and category budgets, live progress, statuses, copy last month, drill-down to transactions |
| Dashboard & analytics (§6.5) | Summary cards; like-for-like month comparison; 6- or 12-month income vs expenses; category breakdown vs last month; spending pace against the budget |
| Alerts (§6.7) | In-app alerts at 75%, 90% and over 100%; deduplicated and re-evaluated on edit and delete |
| Savings goals | Target, date and progress, with the amount needed per month |
| AI parsing (§7, App. A.1) | Sentence → draft → user review → save. Nothing is saved without confirmation; vague input such as "paid 500" gets a clarifying question |
| SpendWise AI assistant (§6.8) | LangGraph workflow covering all PRD intents (see below) |
| Insights (§6.6, App. A.2) | Evidence-backed observations with the numbers shown; the AI may only re-word them |

**Assistant intents:** totals, top categories, budget status, period comparison, savings what-ifs (labelled
hypothetical), goals, general budgeting help, adding an expense, and polite refusals for investment, tax,
credit or insurance questions. Each answer shows the period it covers, the calculated figures, and links to
the supporting transactions.

## How the AI is kept honest

The core rule (PRD §1.2): **all amounts are calculated by code; the model only explains them.**

- **Workflow:** `parse_input → classify_intent → retrieve_financial_data → calculate_metrics → generate_insight →
  safety_check → format_response`.
    - Side branches handle education, clarification, refusals and drafting a transaction.
    - The workflow has no loops and the model never touches the database.
- **Grounding check:** every number in AI-written text must match a number the app calculated. If one doesn't,
  the text is thrown away and the calculated answer is shown instead (`app/ai/grounding.py`).
- **What Claude receives:**
    - It gets only what the task needs: the message, today's date, category names and the calculated figures.
    - It never gets names, emails, passwords, tokens or raw transaction history.
    - User text is fenced off as data, so instructions inside it aren't followed.
- **If Claude is down:** core features keep working. The assistant falls back to rule-based matching, and quick
  add tells the user to enter the transaction manually.

## Decisions on the PRD's open questions (§18.1)

| Question | Decision |
|---|---|
| Currency | Chosen at setup (INR default, 8 options), stored on every record, and locked once transactions exist, so currencies are never mixed |
| CSV import | Included, with a preview; invalid rows are listed with a reason and never silently dropped |
| Budget period | Calendar month |
| Refunds | Recorded as income in the **Refund** category; never netted against expenses |
| Password reset | By emailed single-use link (30 minutes, stored hashed); signs out every device. Email verification isn't built yet |
| Alert policy | One alert per budget, per month, per threshold. A single big jump creates only the highest alert crossed. Past alerts are kept even if spending later drops |

## Project layout

```text
backend/
  app/
    api/          # versioned routers: auth, records, planning, analytics, ai
    core/         # settings, money (Decimal), periods, errors, security
    services/     # business rules and all calculations
    ai/           # LangGraph graphs, handlers, prompts (versioned), grounding, providers (Claude + offline demo)
    models.py     # SQLAlchemy entities
    schemas.py    # Pydantic schemas
  alembic/        # migrations (PostgreSQL)
  tests/          # 90 tests
frontend/         # React + TypeScript + Tailwind + Recharts (Vite)
```

## Security

- **Passwords and sessions:**
    - Passwords are hashed with Argon2id.
    - Access tokens last 30 minutes and are tied to a server-side session, so logging out revokes them at once.
    - Sessions expire after 7 days at most.
- **Ownership:** every query is scoped to the signed-in user from the token, never from the request. Other
  users' records return 404.
- **Rate limits:** on login (per IP and per email), registration and the AI endpoints.
- **CORS:** only the configured origins are allowed.
- **API hardening:**
    - Security headers on every response, and a 1 MB request cap.
    - One error format for all errors, with no stack traces.
- **Money:** amounts are exact `NUMERIC(14,2)` decimals. SQLite stores whole paise instead, because it would
  otherwise add floats.
- **CSV export:** cells that start with `=`, `+`, `-` or `@` are neutralised so they can't run as spreadsheet
  formulas.
- **Production:** the API refuses to start with a placeholder `JWT_SECRET_KEY`.

## Tests

```bash
cd backend && .venv/Scripts/python -m pytest
```

90 tests cover:

- Money and threshold unit tests.
- Auth and security: cross-user access, expired and forged tokens, rate limits, CORS, body size.
- Password reset: no hint whether an email has an account, single-use and expiring links, hashed storage,
  sign-out everywhere, per-email limits.
- Every critical test case in PRD §15.3.
- AI contract tests with a faked Claude: malformed JSON, schema failures, refusals, truncation, timeouts, rate
  limits.
- Grounding rejection, outage fallback and LangGraph routing.

The frontend is type-checked with `npm run typecheck`.

To run the same tests on PostgreSQL, point `TEST_DATABASE_URL` at a disposable database; it's wiped on every
test.

## Database and deployment

Local runs use SQLite and create tables automatically. For PostgreSQL, set `DATABASE_URL` and run
`alembic upgrade head`.

How the live version is deployed:

- **Website:** every push to `main` builds the site and publishes it to GitHub Pages
  (`.github/workflows/pages.yml`). The API address comes from the repository variable `API_URL`.
- **API:** Render runs the `backend` folder (`render.yaml`) and applies migrations on every start. Secrets
  (`DATABASE_URL`, `JWT_SECRET_KEY`, `ANTHROPIC_API_KEY`) live only in Render's settings.
- **Turning on Claude in production:** add `ANTHROPIC_API_KEY` to the Render service's environment.
- **Password reset emails:** set `BREVO_API_KEY` and `EMAIL_FROM_ADDRESS` (a sender verified in Brevo) on
  Render, plus `FRONTEND_URL` (the website address the link opens). Brevo sends over HTTPS because Render's
  free plan blocks SMTP. Until those are set, "Forgot password?" says reset isn't available. Locally, the email
  and its link appear in the API's console.
- **Search and link previews:** the website build puts the landing page's HTML into `index.html`
  (`frontend/scripts/prerender.mjs`), adds the title, description, link-preview tags and structured data, and
  writes `robots.txt` and `sitemap.xml`. Every other page is marked `noindex`. Optional repository variables:
  `SITE_URL` (only needed with a custom domain) and `GOOGLE_SITE_VERIFICATION` (the code from Google Search
  Console's "HTML tag" method). The share picture is `frontend/public/og-image.png`; `npm run social-image`
  redraws it.

`docker compose up --build` runs the API with PostgreSQL. **The Docker files haven't been tested, because Docker
isn't installed on the development machine.**

## Mobile apps (Android and iOS)

The apps are the same React code wrapped by [Capacitor](https://capacitorjs.com) (`frontend/android`,
`frontend/ios`, `frontend/capacitor.config.ts`). They use the same API and accounts as the website, open straight
to the dashboard, handle Android's back button, and keep clear of notches and the home indicator.

- **Android:** `.github/workflows/mobile.yml` builds a signed APK (to share directly) and an AAB (for Google
  Play). Push a tag such as `v1.0.0`, or run the workflow by hand with "publish" ticked, to publish a GitHub
  Release. The latest APK is always at
  <https://github.com/sanchitks/smartspend-ai/releases/latest/download/SmartSpend-AI.apk>.
  The signing key lives outside the repository and in GitHub secrets (`ANDROID_KEYSTORE_BASE64`,
  `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`). Every update must be signed with that same key.
- **iOS:** the workflow builds for the iPhone Simulator to show the project compiles. To install on iPhones you
  need an Apple Developer account. Then sign the app and distribute it through TestFlight or the App Store.
  Apple doesn't allow sharing an installable file the way Android does.
- **Live updates (no reinstall):** every push to `main` also publishes the app's screens on the website
  (`<site>/app-updates/<native fingerprint>.json` plus a zip). The app checks when it starts and when it returns
  to the screen after 30 minutes or more. It downloads new versions in the background, verifies the SHA-256, and
  switches the next time it goes to the background. A version that doesn't start within 10 seconds is rolled
  back and never downloaded again (`src/lib/liveUpdate.ts`, using `@capgo/capacitor-updater` with Capgo's cloud
  service and statistics switched off).
  - The native fingerprint is a hash of the Capacitor plugins and `capacitor.config.ts`. **When either changes,
    tag a new release**: installed apps won't take web code built for different native parts. Instead they show
    a "new version available" banner that downloads the latest APK.
  - `.github/workflows/live-update-test.yml` (run by hand) tests updating, rollback and no-retry on an Android
    emulator. Run it after changing the live-update code or the plugin.
- **The API must allow the apps' origins:** `CORS_ALLOWED_ORIGINS` includes `https://localhost` (Android) and
  `capacitor://localhost` (iOS).
- **Local commands:** `npm run mobile:sync` builds the web app and copies it into both projects.
  `npm run mobile:icons` redraws the icons and splash screens from the logo. Building the Android app locally
  needs Android Studio, and building the iOS app needs a Mac with Xcode.

## Note for Windows

The project folder name contains `&`, which breaks npm's `.cmd` shortcuts. That's why the npm scripts call
`node node_modules/...` directly. Use `npm run dev`, not `npx vite`.

## Not done yet

- Email verification.
- Recurring-transaction suggestions (P2) and email or push notifications (P2).
- Dark mode, and splitting the frontend bundle (charts load with the main bundle).
