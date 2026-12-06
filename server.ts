import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getAiHealthStatus,
  getOllamaConfig,
  runAgriBotChat,
  runCropRecommendation,
  runDecisionEngine,
  runDiseaseDetection,
  runYieldPrediction,
} from './server/ollama.ts';
import { fetchLiveWeatherForecast, geocodeLocation, getWeatherHealthStatus } from './server/weather.ts';
import { DEFAULT_INDIAN_CROP_CATALOG } from './server/cropCatalog.ts';
import {
  createRateLimiter,
  getTelemetrySnapshot,
  incrementApiRequests,
  isAuthorizedAdminEmail,
  optionalAuth,
  recordModuleUsage,
  recordServerError,
  requireAdmin,
  requireAuth,
  type AuthenticatedRequest,
} from './server/security.ts';
import {
  createFarmInFirestore,
  deleteFarmFromFirestore,
  getAdminStatsSummary,
  getFarmFromFirestore,
  listCollectionForAdmin,
  listUserFarmsFromFirestore,
} from './server/firestoreRest.ts';
import {
  generateSafeId,
  MAX_IMAGE_BYTES,
  sanitizeString,
  validateCropInput,
  validateFarmInput,
  validateImageUpload,
  validateYieldInput,
} from './src/utils/agronomy.ts';
import type {
  ChatRequestInput,
  CropInput,
  DecisionInput,
  DiseaseInput,
  FarmPlot,
  YieldInput,
} from './src/types/agrismart.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '8mb' }));

  // Security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    next();
  });

  // Structured API request logger + usage counter (never logs secrets or image payloads)
  app.use('/api', (req, res, next) => {
    incrementApiRequests();
    const start = Date.now();
    res.on('finish', () => {
      const durationMs = Date.now() - start;
      if (process.env.NODE_ENV !== 'test') {
        console.log(`[API] ${req.method} ${req.path} -> ${res.statusCode} (${durationMs}ms)`);
      }
      if (res.statusCode >= 500) {
        recordServerError(req.path, res.statusCode, `HTTP ${res.statusCode} on ${req.method} ${req.path}`);
      }
    });
    next();
  });

  const generalApiLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 120,
    label: 'API',
  });
  const aiApiLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 30,
    label: 'AI',
  });

  app.use('/api', generalApiLimiter);
  app.use('/api', optionalAuth);

  // --- 1. Health & Configuration Status (/api/health, /api/status) ---
  const handleStatus = (_req: Request, res: Response) => {
    const cfg = getOllamaConfig();
    const telemetry = getTelemetrySnapshot();
    const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
    res.json({
      status: 'ok',
      ollamaConfigured: cfg.configured,
      ollamaHost: cfg.hostLabel,
      textModel: cfg.textModel,
      alternativeTextModel: cfg.alternativeTextModel,
      visionModel: cfg.visionModel,
      weatherProvider: 'Open-Meteo Live API',
      firebaseConfigPresent: fs.existsSync(firebaseConfigPath),
      uptimeSeconds: telemetry.uptimeSeconds,
      serverTime: new Date().toISOString(),
    });
  };
  app.get('/api/status', handleStatus);
  app.get('/api/health', handleStatus);

  // --- 2. Authentication Verification Group (/api/auth) ---
  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const u = req.user!;
    res.json({
      uid: u.uid,
      email: u.email,
      emailVerified: u.emailVerified,
      isAdmin: isAuthorizedAdminEmail(u.email, u.emailVerified),
    });
  });

  // --- 3. Farmers Profile Group (/api/farmers) ---
  app.get('/api/farmers/profile', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const u = req.user!;
    res.json({
      uid: u.uid,
      email: u.email,
      displayName: u.name || 'Farmer',
      emailVerified: u.emailVerified,
    });
  });

  // --- 4. Crops Catalog Group (/api/crops) ---
  app.get('/api/crops', (req: Request, res: Response) => {
    const season = sanitizeString(req.query.season, 20);
    const list = season
      ? DEFAULT_INDIAN_CROP_CATALOG.filter((c) => c.season.toLowerCase() === season.toLowerCase())
      : DEFAULT_INDIAN_CROP_CATALOG;
    res.json({ crops: list });
  });

  // --- 5. Weather Group (/api/weather, /api/weather/geocode, /api/weather/forecast) ---
  app.get('/api/weather/geocode', async (req, res) => {
    const q = sanitizeString(req.query.q, 80);
    if (q.length < 2) {
      res.status(400).json({ error: 'Please enter at least 2 characters to search a town or district.' });
      return;
    }
    try {
      const result = await geocodeLocation(q);
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to search locations right now.';
      recordServerError('/api/weather/geocode', 502, msg);
      res.status(502).json({ error: msg });
    }
  });

  const handleWeatherForecast = async (req: Request, res: Response) => {
    recordModuleUsage('weather');
    const lat = Number(req.query.lat ?? 22.5645);
    const lon = Number(req.query.lon ?? 72.9289);
    const label = sanitizeString(req.query.label, 120) || 'Anand, Gujarat';

    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      res.status(400).json({ error: 'Valid latitude (-90..90) and longitude (-180..180) are required.' });
      return;
    }

    try {
      const report = await fetchLiveWeatherForecast(lat, lon, label);
      res.json(report);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach Open-Meteo weather service.';
      recordServerError('/api/weather/forecast', 502, msg);
      res.status(502).json({
        error: msg,
        provider: 'Open-Meteo',
        source: 'UNAVAILABLE',
      });
    }
  };
  app.get('/api/weather', handleWeatherForecast);
  app.get('/api/weather/forecast', handleWeatherForecast);

  // --- 6. Crop Recommendation (/api/recommendations, /api/crop, /api/ai/crop) ---
  const handleCrop = async (req: Request, res: Response) => {
    recordModuleUsage('crop');
    const body = req.body as Partial<CropInput>;
    const validation = validateCropInput(body);
    if (!validation.valid) {
      res.status(400).json({ error: 'Please check your soil and field values.', details: validation.errors });
      return;
    }

    const input: CropInput = {
      nitrogen: Number(body.nitrogen),
      phosphorus: Number(body.phosphorus),
      potassium: Number(body.potassium),
      soilPh: Number(body.soilPh),
      temperatureC: Number(body.temperatureC),
      rainfallMm: Number(body.rainfallMm),
      humidityPct: Number(body.humidityPct),
      areaAcres: Number(body.areaAcres),
      soilType: body.soilType || 'Alluvial',
      irrigationType: body.irrigationType || 'Canal',
      season: body.season || 'Kharif',
      district: sanitizeString(body.district, 80) || 'Anand',
      state: sanitizeString(body.state, 80) || 'Gujarat',
      modelOverride:
        body.modelOverride === 'qwen2.5'
          ? 'qwen2.5'
          : body.modelOverride === 'llama3.2'
            ? 'llama3.2'
            : undefined,
    };

    try {
      const result = await runCropRecommendation(input);
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Crop recommendation failed.';
      recordServerError('/api/recommendations', 502, msg);
      res.status(502).json({ error: msg });
    }
  };
  app.post('/api/recommendations', aiApiLimiter, handleCrop);
  app.post('/api/crop', aiApiLimiter, handleCrop);
  app.post('/api/ai/crop', aiApiLimiter, handleCrop);

  // --- 7. Plant Disease Detection (/api/disease, /api/ai/disease) ---
  const handleDisease = async (req: Request, res: Response) => {
    recordModuleUsage('disease');
    const body = req.body as Partial<DiseaseInput>;
    const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64 : '';
    const mimeType = sanitizeString(body.mimeType, 40);

    if (!imageBase64) {
      res.status(400).json({ error: 'Please upload a plant leaf image to inspect.' });
      return;
    }

    const rawBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');
    const approxBytes = Math.ceil((rawBase64.length * 3) / 4);
    const imgCheck = validateImageUpload(mimeType, approxBytes);
    if (!imgCheck.valid) {
      res.status(400).json({ error: imgCheck.error });
      return;
    }
    if (approxBytes > MAX_IMAGE_BYTES) {
      res.status(413).json({ error: 'Image exceeds the 5 MB upload limit.' });
      return;
    }

    const input: DiseaseInput = {
      imageBase64: rawBase64,
      mimeType,
      fileName: sanitizeString(body.fileName, 120) || 'leaf.jpg',
      cropName: sanitizeString(body.cropName, 80) || 'Crop Leaf',
      symptomsNote: sanitizeString(body.symptomsNote, 500),
      district: sanitizeString(body.district, 80),
      season: body.season,
    };

    try {
      const result = await runDiseaseDetection(input);
      if (!result.available) {
        res.status(503).json(result);
        return;
      }
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Plant disease analysis failed.';
      recordServerError('/api/disease', 502, msg);
      res.status(502).json({ error: msg });
    }
  };
  app.post('/api/disease', aiApiLimiter, handleDisease);
  app.post('/api/ai/disease', aiApiLimiter, handleDisease);

  // --- 8. Crop Yield Prediction (/api/yield, /api/ai/yield) ---
  const handleYield = async (req: Request, res: Response) => {
    recordModuleUsage('yield');
    const body = req.body as Partial<YieldInput>;
    const validation = validateYieldInput(body);
    if (!validation.valid) {
      res.status(400).json({ error: 'Please check your crop and field inputs.', details: validation.errors });
      return;
    }

    const prevHarvest = Number(body.previousHarvestQuintalsPerAcre);
    const input: YieldInput = {
      cropName: sanitizeString(body.cropName, 80),
      areaAcres: Number(body.areaAcres),
      season: body.season || 'Kharif',
      soilType: body.soilType || 'Alluvial',
      irrigationType: body.irrigationType || 'Canal',
      nitrogen: Number(body.nitrogen) || 70,
      phosphorus: Number(body.phosphorus) || 35,
      potassium: Number(body.potassium) || 45,
      soilPh: Number(body.soilPh) || 7.0,
      expectedRainfallMm: Number(body.expectedRainfallMm) || 550,
      temperatureC: Number.isFinite(Number(body.temperatureC)) ? Number(body.temperatureC) : undefined,
      fertilizerLevel: body.fertilizerLevel || 'Balanced',
      district: sanitizeString(body.district, 80) || 'Anand',
      previousHarvestQuintalsPerAcre:
        Number.isFinite(prevHarvest) && prevHarvest > 0 ? prevHarvest : undefined,
      previousHarvestNotes: sanitizeString(body.previousHarvestNotes, 200),
      modelOverride:
        body.modelOverride === 'qwen2.5'
          ? 'qwen2.5'
          : body.modelOverride === 'llama3.2'
            ? 'llama3.2'
            : undefined,
    };

    try {
      const result = await runYieldPrediction(input);
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Yield prediction failed.';
      recordServerError('/api/yield', 502, msg);
      res.status(502).json({ error: msg });
    }
  };
  app.post('/api/yield', aiApiLimiter, handleYield);
  app.post('/api/ai/yield', aiApiLimiter, handleYield);

  // --- 9. AgriBot AI Chatbot (/api/chat, /api/ai/chat) ---
  const handleChat = async (req: Request, res: Response) => {
    recordModuleUsage('chat');
    const body = req.body as Partial<ChatRequestInput>;
    const message = sanitizeString(body.message, 2000);
    if (!message) {
      res.status(400).json({ error: 'Please type a farming question for AgriBot.' });
      return;
    }

    const history = Array.isArray(body.history)
      ? body.history
          .filter(
            (h): h is { sender: 'user' | 'assistant'; content: string } =>
              (h?.sender === 'user' || h?.sender === 'assistant') && typeof h?.content === 'string'
          )
          .slice(-8)
      : [];

    const language =
      body.language === 'Hindi' || body.language === 'Gujarati' ? body.language : 'English';

    try {
      const result = await runAgriBotChat({
        message,
        language,
        modelOverride:
          body.modelOverride === 'qwen2.5'
            ? 'qwen2.5'
            : body.modelOverride === 'llama3.2'
              ? 'llama3.2'
              : undefined,
        history,
        farmContext: body.farmContext,
      });
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AgriBot could not respond right now.';
      recordServerError('/api/chat', 502, msg);
      res.status(502).json({ error: msg });
    }
  };
  app.post('/api/chat', aiApiLimiter, handleChat);
  app.post('/api/ai/chat', aiApiLimiter, handleChat);

  // --- 10. AI Decision Engine (/api/decision-engine, /api/decision, /api/ai/decision) ---
  const handleDecision = async (req: Request, res: Response) => {
    recordModuleUsage('decision');
    const body = req.body as Partial<DecisionInput>;
    if (!body.farm || !sanitizeString(body.farm.name, 100)) {
      res.status(400).json({ error: 'Please select a farm plot before generating a decision plan.' });
      return;
    }

    const input: DecisionInput = {
      farm: {
        name: sanitizeString(body.farm.name, 100),
        district: sanitizeString(body.farm.district, 80) || 'Anand',
        state: sanitizeString(body.farm.state, 80) || 'Gujarat',
        areaAcres: Number(body.farm.areaAcres) || 2,
        soilType: body.farm.soilType || 'Alluvial',
        irrigationType: body.farm.irrigationType || 'Canal',
        season: body.farm.season || 'Kharif',
        currentCrop: sanitizeString(body.farm.currentCrop, 80),
        nitrogen: Number(body.farm.nitrogen) || 70,
        phosphorus: Number(body.farm.phosphorus) || 35,
        potassium: Number(body.farm.potassium) || 45,
        soilPh: Number(body.farm.soilPh) || 7.0,
      },
      weatherSummary: sanitizeString(body.weatherSummary, 400) || 'Moderate seasonal conditions',
      weatherSource: body.weatherSource === 'LIVE_OPEN_METEO' ? 'LIVE_OPEN_METEO' : 'UNAVAILABLE',
      recentDiseaseNote: sanitizeString(body.recentDiseaseNote, 300) || 'None reported',
      recentYieldNote: sanitizeString(body.recentYieldNote, 240),
      recentActivitiesNote: sanitizeString(body.recentActivitiesNote, 300),
      farmerGoal: sanitizeString(body.farmerGoal, 240) || 'Healthy harvest and water efficiency',
      modelOverride:
        body.modelOverride === 'qwen2.5'
          ? 'qwen2.5'
          : body.modelOverride === 'llama3.2'
            ? 'llama3.2'
            : undefined,
    };

    try {
      const result = await runDecisionEngine(input);
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Decision Engine failed to generate plan.';
      recordServerError('/api/decision-engine', 502, msg);
      res.status(502).json({ error: msg });
    }
  };
  app.post('/api/decision-engine', aiApiLimiter, handleDecision);
  app.post('/api/decision', aiApiLimiter, handleDecision);
  app.post('/api/ai/decision', aiApiLimiter, handleDecision);

  // --- 11. Notifications Group (/api/notifications) ---
  app.get('/api/notifications', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const list = await listCollectionForAdmin<Record<string, unknown>>(
        'notifications',
        req.user!.token,
        50
      ).catch(() => []);
      res.json({ notifications: list });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load notifications.';
      res.status(502).json({ error: msg });
    }
  });

  // --- 12. Authenticated Farm Management API (/api/farms) ---
  app.get('/api/farms', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const farms = await listUserFarmsFromFirestore(req.user!.uid, req.user!.token);
      res.json({ farms });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load farms.';
      recordServerError('/api/farms', 502, msg);
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/farms', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as Partial<FarmPlot>;
    const validation = validateFarmInput(body);
    if (!validation.valid) {
      res.status(400).json({ error: 'Invalid farm plot fields.', details: validation.errors });
      return;
    }

    const nowIso = new Date().toISOString();
    const farm: FarmPlot = {
      id: generateSafeId('farm'),
      ownerId: req.user!.uid,
      name: sanitizeString(body.name, 100),
      district: sanitizeString(body.district, 80),
      state: sanitizeString(body.state, 80),
      latitude: Number(body.latitude),
      longitude: Number(body.longitude),
      areaAcres: Number(body.areaAcres),
      soilType: body.soilType || 'Alluvial',
      irrigationType: body.irrigationType || 'Canal',
      season: body.season || 'Kharif',
      currentCrop: sanitizeString(body.currentCrop, 80),
      sowingDate: sanitizeString(body.sowingDate, 30) || undefined,
      expectedHarvestDate: sanitizeString(body.expectedHarvestDate, 30) || undefined,
      nitrogen: Number(body.nitrogen),
      phosphorus: Number(body.phosphorus),
      potassium: Number(body.potassium),
      soilPh: Number(body.soilPh),
      soilTestDate: sanitizeString(body.soilTestDate, 30) || undefined,
      soilTestLab: sanitizeString(body.soilTestLab, 100) || undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    try {
      const created = await createFarmInFirestore(farm, req.user!.token);
      res.status(201).json({ farm: created });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to create farm plot.';
      recordServerError('/api/farms', 502, msg);
      res.status(502).json({ error: msg });
    }
  });

  app.delete('/api/farms/:farmId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const farmId = sanitizeString(req.params.farmId, 128);
    try {
      const existing = await getFarmFromFirestore(farmId, req.user!.token);
      if (!existing) {
        res.status(404).json({ error: 'Farm plot not found.' });
        return;
      }
      if (existing.ownerId !== req.user!.uid) {
        res.status(403).json({ error: 'You do not have permission to delete this farm plot.' });
        return;
      }
      await deleteFarmFromFirestore(farmId, req.user!.token);
      res.json({ deleted: true, id: farmId });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete farm plot.';
      recordServerError(`/api/farms/${farmId}`, 502, msg);
      res.status(502).json({ error: msg });
    }
  });

  // --- 13. Secure Admin Operations & Telemetry API (/api/admin/*) ---
  app.get('/api/admin/health', requireAuth, requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
    const telemetry = getTelemetrySnapshot();
    const aiStatus = getAiHealthStatus();
    const weatherStatus = getWeatherHealthStatus();
    res.json({
      status: weatherStatus.lastStatus === 'error' ? 'degraded' : 'ok',
      uptimeSeconds: telemetry.uptimeSeconds,
      requestsTotal: telemetry.requestsTotal,
      moduleUsage: telemetry.moduleUsage,
      aiStatus,
      weatherStatus,
      recentErrors: telemetry.recentErrors,
      serverTime: new Date().toISOString(),
    });
  });

  app.get('/api/admin/errors', requireAuth, requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
    const telemetry = getTelemetrySnapshot();
    res.json({ errors: telemetry.recentErrors });
  });

  app.get('/api/admin/overview', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const summary = await getAdminStatsSummary(req.user!.token);
      res.json({
        ...summary,
        telemetry: getTelemetrySnapshot(),
        aiStatus: getAiHealthStatus(),
        weatherStatus: getWeatherHealthStatus(),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load admin overview.';
      recordServerError('/api/admin/overview', 502, msg);
      res.status(502).json({ error: msg });
    }
  });

  app.get('/api/admin/farmers', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const summary = await getAdminStatsSummary(req.user!.token);
      res.json({ farmers: summary.users });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load farmer directory.';
      recordServerError('/api/admin/farmers', 502, msg);
      res.status(502).json({ error: msg });
    }
  });

  app.get('/api/admin/reports', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const summary = await getAdminStatsSummary(req.user!.token);
      res.json({
        generatedAt: new Date().toISOString(),
        ...summary,
        telemetry: getTelemetrySnapshot(),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to generate admin report.';
      res.status(502).json({ error: msg });
    }
  });

  // Unknown /api routes return structured 404 JSON
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Centralized Express error handler
  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    const msg = err instanceof Error ? err.message : 'Unexpected server error.';
    recordServerError(req.path, 500, msg);
    res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}

async function startServer() {
  const app = createApp();
  const httpServer = http.createServer(app);

  const distDir = path.resolve(__dirname, 'dist');
  const serveStaticProd =
    (IS_PROD || process.env.npm_lifecycle_event === 'start') &&
    fs.existsSync(path.join(distDir, 'index.html'));

  if (!serveStaticProd) {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`AgriSmart server listening on http://0.0.0.0:${PORT}`);
  });
}

const isEntrypoint =
  process.argv[1] &&
  path.resolve(process.argv[1]).toLowerCase() === path.resolve(__filename).toLowerCase();

if (isEntrypoint) {
  startServer().catch((err) => {
    console.error('Failed to start AgriSmart server:', err);
    process.exit(1);
  });
}
