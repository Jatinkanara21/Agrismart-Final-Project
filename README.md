# AgriSmart — AI Agriculture Platform

**Smart Farming. Better Decisions. Stronger Futures.**

AgriSmart is a full-stack agricultural decision support platform built for Indian farmers, agricultural experts, and platform administrators. It combines real **Open-Meteo** weather forecasts, **Ollama Cloud** AI (`llama3.2`, `qwen2.5`, `llama3.2-vision`), **Firebase Authentication & Cloud Firestore**, **Recharts** agricultural analytics, and responsive mobile-first dashboards in **English, Hindi (हिंदी), and Gujarati (ગુજરાતી)**.

## Technology Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Recharts, Lucide React
- **Backend:** Node.js, Express.js, TypeScript (`tsx`)
- **Authentication & Database:** Firebase Authentication (Email/Password, Password Reset, Email Verification, Google Sign-In) + Cloud Firestore + strict `firestore.rules`
- **AI Services:** Ollama Cloud REST API (`llama3.2` text, optional `qwen2.5`, `llama3.2-vision` for leaf diagnostics) with honest fallback and unavailability reporting
- **Weather:** Open-Meteo Forecast & Geocoding APIs

## Roles & Access Control

- **Farmer (`farmer`):** Farm plot management, live weather & spray checks, AI crop recommendations, leaf disease scans, yield predictions (Quintals, Kg, INR), 7-day decision engine, and AgriBot.
- **Agricultural Expert (`expert`):** Full farmer workspace plus **Crop Catalog Management** (Kharif/Rabi/Zaid crop profiles, NPK/pH bands) and **Notifications & Regional Advisories** publishing.
- **Administrator (`admin`):** Full platform management, **User Role Management**, **Analytics & CSV Report Export**, **Admin Audit Logs**, **System Health & AI/Weather Probes**, and backend error monitoring. Admin registration is never self-assigned and is restricted to verified authorized admin emails (`ADMIN_EMAILS`).

## Core Application Modules

1. **Authentication & Verification Gate** — Login, Registration (Farmer or Agricultural Expert), Forgot Password / Reset email, Google Sign-In, and email verification enforcement before writing farm data.
2. **Farmer Overview Dashboard** — Welcome summary, cultivated area (acres & hectares), weather snapshot, Recharts 7-day temperature & rainfall trend chart, active crop plans, disease alerts, yield summaries, recent activities, and regional advisories.
3. **Crop Recommendation** — Evaluates Indian state/district, soil type, pH, NPK, temperature, humidity, rainfall, irrigation, and Kharif/Rabi/Zaid seasons with uncertainty & lab-verification disclosures.
4. **Plant Disease Detection** — Leaf photograph upload and mobile camera capture (`capture="environment"`), image validation (JPEG/PNG/WebP up to 5 MB), and **Llama 3.2 Vision** analysis. Honestly reports HTTP `503` unavailability with retry controls when Vision AI is unconfigured or unsupported — never fabricates diagnoses.
5. **Crop Yield Prediction** — Forecasts yield in quintals/acre, kg/acre, total quintals, kg, metric tonnes, and estimated gross value in INR, with Recharts comparison separating actual historical harvests from estimated predictions.
6. **Live Weather & Agricultural Alerts** — Keyless **Open-Meteo** geocoding, device GPS lookup, and 7-day forecast with Recharts charts, source/timestamp attribution, spraying-window checks, irrigation alerts, heat warnings, and heavy rainfall warnings.
7. **AgriBot AI Assistant** — Conversational farming advisor in English, Hindi, or Gujarati using saved farm plot context (`llama3.2` or optional `qwen2.5`).
8. **Farm Management** — Farm plot CRUD with Indian states/districts & GPS lookup, soil test records, sowing/harvest dates, irrigation & fertilizer activity logs, and past harvest records.
9. **AI Decision Engine** — Combines soil, crop, weather, disease scans, yield estimates, and farm history into prioritized action blocks labeled with explicit evidence tags (`Verified Farm Data`, `Live Open-Meteo Weather`, `AI / Rule Advisory`).
10. **Expert & Admin Workspace** — Role-guarded views for crop catalog curation, regional advisory broadcasts, user role assignment, Recharts module telemetry, CSV report export, audit logs, and system health diagnostics.

## Firestore Collections (`firebase-blueprint.json` & `firestore.rules`)

- `users` — Farmer, expert, and admin profiles (owner/admin read; role locked against self-escalation)
- `admins` — Trusted administrator registry
- `farms` — Owner-isolated farm plots, soil parameters, and harvest history
- `crops` — Regional Kharif/Rabi/Zaid crop catalog (authenticated read, expert/admin write)
- `crop_recommendations`, `disease_detections`, `yield_predictions`, `analyses` — Owner-isolated module analyses tied to verified owned farms
- `weather_records` — Saved weather snapshots per farmer
- `farming_activities` — Field activity logs (sowing, irrigation, fertilization, spraying, harvest)
- `conversations` — AgriBot conversation history
- `notifications` — Active regional advisories & alerts (expert/admin publish)
- `admin_logs` — Append-only administrator audit log

## Backend API Route Groups (`server.ts`)

| Route Group | Methods & Purpose |
| :--- | :--- |
| `/api/status`, `/api/health` | Safe server, AI, and Open-Meteo health/configuration status (never exposes secrets) |
| `/api/auth/me` | Verified Firebase caller identity, email verification status, and role lookup |
| `/api/farmers/profile` | Authenticated farmer/user profile get & update |
| `/api/crops` | Crop catalog listing (`GET` public baseline/merged, `POST` expert/admin validated create) |
| `/api/weather`, `/api/weather/forecast`, `/api/weather/geocode` | Open-Meteo 7-day agricultural forecast & Indian district/town geocoding |
| `/api/recommendations`, `/api/crop`, `/api/ai/crop` | Soil & season crop recommendation (`llama3.2` / `qwen2.5` or `RULE_BASELINE`) |
| `/api/disease`, `/api/ai/disease` | Leaf photo disease inspection via `llama3.2-vision` (`503` if unavailable) |
| `/api/yield`, `/api/ai/yield` | Harvest yield prediction (`Quintals`, `Kg`, `INR`) with historical harvest comparison |
| `/api/chat`, `/api/ai/chat` | AgriBot multilingual Q&A (`English`, `Hindi`, `Gujarati`) |
| `/api/decision-engine`, `/api/decision`, `/api/ai/decision` | Unified 7-day decision plan with risk indicators & evidence-tagged actions |
| `/api/notifications` | Authenticated regional advisories & farming alerts |
| `/api/farms` | Authenticated owner-scoped farm plot CRUD (`GET`, `POST`, `PATCH`, `DELETE`) |
| `/api/admin/*` | Authenticated admin-only `/health`, `/errors`, `/overview`, `/farmers`, `/reports` |

## Environment Variables

Copy `.env.example` to `.env` (never prefix private keys with `VITE_`):

```env
OLLAMA_BASE_URL="https://ollama.com"
OLLAMA_API_KEY="your-ollama-cloud-api-key"
OLLAMA_TEXT_MODEL="llama3.2"
OLLAMA_ALT_TEXT_MODEL="qwen2.5"
OLLAMA_VISION_MODEL="llama3.2-vision"
OLLAMA_TIMEOUT_MS="28000"
OPEN_METEO_TIMEOUT_MS="10000"
ADMIN_EMAILS="jatinkanara2006@gmail.com"
PORT="3000"
```

## Installation & Local Development

```bash
npm install
npm run dev
```

Run checks, security rules verification, tests, and production build:

```bash
npm run lint
npm run lint:rules
npm test
npm run build
```

Run in production mode locally:

```bash
NODE_ENV=production PORT=3000 npm start
```

## Deploying Firestore Rules & Render Hosting

1. **Firebase Hosting & Firestore Security Rules:**
   ```bash
   firebase login --reauth
   npm run build
   firebase deploy --only hosting,firestore:rules
   ```
   (`firebase.json` configures Hosting for `dist/` with SPA rewrites and deploys `firestore.rules` to database `ai-studio-b0090ecb-d0e2-4a50-ab9e-309da8dc9d64` on project `gen-lang-client-0599379362`.)
2. **GitHub Pages:** Automatically builds & deploys on push to `main` via `.github/workflows/pages.yml`.
3. **Render Blueprint Deployment:**
   AgriSmart includes [`render.yaml`](render.yaml) for Render deployment:
   - **Runtime:** Node 22+
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/api/health`
   - Set `OLLAMA_API_KEY` and `NODE_ENV=production` in Render Environment Variables.
