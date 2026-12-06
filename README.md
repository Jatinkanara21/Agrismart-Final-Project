# AgriSmart — AI Agriculture Platform for Indian Farmers

AgriSmart is a full-stack agricultural decision support platform built for Indian farmers and agricultural extension administrators. It combines real **Open-Meteo** weather forecasts, **Ollama Cloud** AI (`llama3.2`, `qwen2.5`, `llama3.2-vision`), **Firebase Authentication & Cloud Firestore**, and responsive mobile-first dashboards in **English, Hindi (हिंदी), and Gujarati (ગુજરાતી)**.

## Core Modules

1. **Farmer Overview Dashboard** — Welcome summary, cultivated area (acres & hectares), active crop plans, disease scan history, yield summaries, 7-day rainfall chart, recent activities, and regional advisories.
2. **Crop Recommendation** — Evaluates Indian state/district, soil type, pH, NPK, temperature, humidity, rainfall, irrigation, and Kharif/Rabi/Zaid seasons with uncertainty & lab-verification disclosures.
3. **Plant Disease Detection** — Leaf photograph upload and mobile camera capture (`capture="environment"`), image validation (JPEG/PNG/WebP up to 5 MB), and **Llama 3.2 Vision** analysis. Honestly reports unavailability (HTTP `503`) with retry controls when Vision AI is unconfigured or unsupported — never fabricates diagnoses.
4. **Crop Yield Prediction** — Forecasts yield in quintals/acre, kg/acre, total quintals, kg, and metric tonnes, with explicit visual comparison separating actual historical harvests from future estimates.
5. **Live Weather & Agricultural Alerts** — Keyless **Open-Meteo** geocoding and 7-day forecast with source/timestamp attribution, spraying-window checks, irrigation alerts, heat warnings, and heavy rainfall warnings (no fabricated live weather data).
6. **AgriBot AI Assistant** — Conversational farming advisor in English, Hindi, or Gujarati using saved farm plot context (`llama3.2` or optional `qwen2.5`).
7. **Farm Management** — Farm plot CRUD with Indian states/districts & GPS lookup, soil test records, sowing/harvest dates, irrigation & fertilizer activity logs, and past harvest records.
8. **AI Decision Engine** — Combines soil, crop, weather, disease scans, yield estimates, and farm history into priority actions with explicit reasoning.
9. **Admin Dashboard** — Platform overview, farmer & plot directory, regional advisory broadcasting, live AI/weather health checks, and backend error monitoring (`/api/admin/*`).

## Backend API Endpoints

| Route Group | Methods & Purpose |
| :--- | :--- |
| `/api/status`, `/api/health` | Safe server health and configuration status (no secrets exposed) |
| `/api/weather`, `/api/weather/forecast`, `/api/weather/geocode` | Open-Meteo 7-day agricultural forecast & Indian district/town geocoding |
| `/api/crop` (alias `/api/ai/crop`) | Soil & season crop recommendation (`llama3.2` / `qwen2.5` or deterministic rule baseline) |
| `/api/disease` (alias `/api/ai/disease`) | Leaf photo disease inspection via `llama3.2-vision` (returns `503` if unavailable) |
| `/api/yield` (alias `/api/ai/yield`) | Harvest yield prediction with historical harvest comparison |
| `/api/chat` (alias `/api/ai/chat`) | AgriBot multilingual Q&A (`English`, `Hindi`, `Gujarati`) |
| `/api/decision` (alias `/api/ai/decision`) | Unified 7-day decision plan with risk indicators & reasoning |
| `/api/farms` | Authenticated (`Bearer <Firebase ID Token>`) owner-scoped farm plot CRUD |
| `/api/admin/*` | Authenticated admin-only telemetry, error logs, and platform overview |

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

## Local Setup & Verification

```bash
npm install
npm run dev
```

Run checks and tests:

```bash
npm run lint
npm run lint:rules
npm test
npm run build
```

## Render Deployment

AgriSmart includes [`render.yaml`](render.yaml) for one-click Render Blueprint deployment:
- **Runtime**: Node 22+
- **Build Command**: `npm install && npm run build`
- **Start Command**: `npm start`
- **Health Check Path**: `/api/health`
- Set `OLLAMA_API_KEY` and `NODE_ENV=production` in Render Environment Variables.
