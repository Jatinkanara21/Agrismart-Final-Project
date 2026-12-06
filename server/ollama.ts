import type {
  ChatRequestInput,
  ChatResponse,
  CropInput,
  CropRecommendationResponse,
  DecisionInput,
  DecisionPlanResponse,
  DiseaseDetectionResponse,
  DiseaseInput,
  YieldInput,
  YieldPredictionResponse,
} from '../src/types/agrismart.ts';
import {
  computeDemoAgriBotReply,
  computeDemoCropRecommendation,
  computeDemoDecisionPlan,
  computeDemoYieldPrediction,
  computeDiseaseUnavailableResponse,
  CROP_LIMITATIONS_DISCLAIMER,
} from '../src/utils/agronomy.ts';

export interface OllamaConfig {
  configured: boolean;
  baseUrl: string;
  hostLabel: string;
  apiKey: string;
  textModel: string;
  alternativeTextModel: string;
  visionModel: string;
  timeoutMs: number;
}

const aiHealthState: {
  visionSupported: boolean | null;
  lastCheckedAt: string | null;
  lastError: string | null;
} = {
  visionSupported: null,
  lastCheckedAt: null,
  lastError: null,
};

export function getAiHealthStatus() {
  const cfg = getOllamaConfig();
  return {
    configured: cfg.configured,
    host: cfg.hostLabel,
    textModel: cfg.textModel,
    alternativeTextModel: cfg.alternativeTextModel,
    visionModel: cfg.visionModel,
    visionSupported: cfg.configured ? aiHealthState.visionSupported : false,
    lastCheckedAt: aiHealthState.lastCheckedAt,
    lastError: aiHealthState.lastError,
  };
}

export function getOllamaConfig(): OllamaConfig {
  const rawBase = (process.env.OLLAMA_BASE_URL || 'https://ollama.com').trim().replace(/\/+$/, '');
  let safeBase = 'https://ollama.com';
  let hostLabel = 'ollama.com';
  try {
    const parsed = new URL(rawBase);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      safeBase = parsed.origin + parsed.pathname.replace(/\/+$/, '');
      hostLabel = parsed.host;
    }
  } catch {
    safeBase = 'https://ollama.com';
    hostLabel = 'ollama.com';
  }

  const apiKey = (process.env.OLLAMA_API_KEY || '').trim();
  const textModel = (process.env.OLLAMA_TEXT_MODEL || 'llama3.2').trim() || 'llama3.2';
  const alternativeTextModel = (process.env.OLLAMA_ALT_TEXT_MODEL || 'qwen2.5').trim() || 'qwen2.5';
  const visionModel = (process.env.OLLAMA_VISION_MODEL || 'llama3.2-vision').trim() || 'llama3.2-vision';
  const timeoutMs = Math.min(60000, Math.max(5000, Number(process.env.OLLAMA_TIMEOUT_MS) || 28000));

  return {
    configured: apiKey.length > 0,
    baseUrl: safeBase,
    hostLabel,
    apiKey,
    textModel,
    alternativeTextModel,
    visionModel,
    timeoutMs,
  };
}

interface OllamaChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
  images?: string[];
}

let cachedTags: { fetchedAt: number; baseUrl: string; models: string[] } | null = null;

async function fetchAvailableOllamaModels(cfg: OllamaConfig): Promise<string[]> {
  if (cachedTags && cachedTags.baseUrl === cfg.baseUrl && Date.now() - cachedTags.fetchedAt < 300000) {
    return cachedTags.models;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${cfg.baseUrl}/api/tags`, {
      headers: { Authorization: `Bearer ${cfg.apiKey}` },
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { models?: Array<{ name?: string }> };
    const models = (data.models || [])
      .map((m) => (typeof m?.name === 'string' ? m.name.trim() : ''))
      .filter(Boolean);
    cachedTags = { fetchedAt: Date.now(), baseUrl: cfg.baseUrl, models };
    return models;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

const KNOWN_VISION_MODELS = ['llama3.2-vision', 'qwen2.5vl', 'llava', 'gemma4:31b', 'gemma4', 'minicpm-v'];

function isVisionCapableModel(modelName: string): boolean {
  const lower = modelName.toLowerCase();
  return KNOWN_VISION_MODELS.some((v) => lower === v || lower.startsWith(`${v}:`) || lower.includes('vision') || lower.includes('vl'));
}

function pickFallbackModel(available: string[], isVision: boolean): string | null {
  if (!available.length) return null;
  if (isVision) {
    for (const candidate of KNOWN_VISION_MODELS) {
      const exact = available.find((m) => m === candidate || m.startsWith(`${candidate}:`));
      if (exact) return exact;
    }
    const anyVision = available.find((m) => isVisionCapableModel(m));
    return anyVision || null;
  }

  const preferredText = ['llama3.2', 'qwen2.5', 'gemma4:31b', 'deepseek-v4.1-flash', 'mistral-large-4'];
  for (const candidate of preferredText) {
    const exact = available.find((m) => m === candidate || m.startsWith(`${candidate}:`));
    if (exact) return exact;
  }
  return available[0];
}

async function sendOllamaRequest(
  cfg: OllamaConfig,
  messages: OllamaChatMessage[],
  options: { model: string; expectJson?: boolean }
): Promise<{ ok: true; content: string } | { ok: false; status: number; errText: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);

  try {
    const response = await fetch(`${cfg.baseUrl}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify({
        model: options.model,
        messages,
        stream: false,
        ...(options.expectJson ? { format: 'json' } : {}),
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errSnippet = (await response.text().catch(() => '')).slice(0, 200);
      return { ok: false, status: response.status, errText: errSnippet || response.statusText };
    }

    const data = (await response.json()) as {
      message?: { content?: string };
      response?: string;
    };

    const content = data.message?.content ?? data.response ?? '';
    if (!content.trim()) {
      throw new Error('Ollama Cloud returned an empty response.');
    }
    aiHealthState.lastCheckedAt = new Date().toISOString();
    aiHealthState.lastError = null;
    return { ok: true, content };
  } catch (err) {
    const errMsg =
      err instanceof Error && err.name === 'AbortError'
        ? `Ollama Cloud request timed out after ${Math.round(cfg.timeoutMs / 1000)} seconds.`
        : err instanceof Error
          ? err.message
          : 'Ollama Cloud request failed.';
    aiHealthState.lastCheckedAt = new Date().toISOString();
    aiHealthState.lastError = errMsg;
    throw new Error(errMsg);
  } finally {
    clearTimeout(timer);
  }
}

async function callOllamaChat(
  messages: OllamaChatMessage[],
  options: { model: string; expectJson?: boolean; isVision?: boolean }
): Promise<{ content: string; modelUsed: string }> {
  const cfg = getOllamaConfig();
  if (!cfg.configured) {
    throw new Error('OLLAMA_NOT_CONFIGURED');
  }

  if (options.isVision && !isVisionCapableModel(options.model)) {
    aiHealthState.visionSupported = false;
    throw new Error(`Configured model "${options.model}" does not support image vision input.`);
  }

  const first = await sendOllamaRequest(cfg, messages, options);
  if ('content' in first) {
    if (options.isVision) aiHealthState.visionSupported = true;
    return { content: first.content, modelUsed: options.model };
  }

  // If the requested model isn't available, check /api/tags and retry only with an appropriate model
  if (first.status === 404) {
    const available = await fetchAvailableOllamaModels(cfg);
    const fallbackModel = pickFallbackModel(available, Boolean(options.isVision));
    if (fallbackModel && fallbackModel !== options.model) {
      const retry = await sendOllamaRequest(cfg, messages, {
        ...options,
        model: fallbackModel,
      });
      if ('content' in retry) {
        if (options.isVision) aiHealthState.visionSupported = true;
        return { content: retry.content, modelUsed: fallbackModel };
      }
      const msg = `Ollama Cloud returned HTTP ${retry.status}: ${retry.errText}`;
      aiHealthState.lastCheckedAt = new Date().toISOString();
      aiHealthState.lastError = msg;
      if (options.isVision) aiHealthState.visionSupported = false;
      throw new Error(msg);
    }
  }

  const msg = `Ollama Cloud returned HTTP ${first.status}: ${first.errText}`;
  aiHealthState.lastCheckedAt = new Date().toISOString();
  aiHealthState.lastError = msg;
  if (options.isVision) aiHealthState.visionSupported = false;
  throw new Error(msg);
}

function resolveTextModel(cfg: OllamaConfig, override?: 'llama3.2' | 'qwen2.5'): string {
  if (override === 'llama3.2' || override === 'qwen2.5') {
    return override;
  }
  return cfg.textModel;
}

function extractJsonObject<T>(raw: string): T {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('Could not parse JSON structure from Ollama response.');
  }
  return JSON.parse(candidate.slice(start, end + 1)) as T;
}

function buildRuleBaselineNotice(err: unknown): string {
  const raw = err instanceof Error ? err.message : 'Upstream service unavailable';
  if (/HTTP 402/i.test(raw)) {
    return 'Rule-Based Fallback Active: Ollama Cloud returned HTTP 402 (usage credits or plan required). Showing transparent deterministic Indian agronomy guidance — not live AI.';
  }
  if (/HTTP 401|HTTP 403/i.test(raw)) {
    return 'Rule-Based Fallback Active: Ollama Cloud rejected the configured API key (HTTP 401/403). Showing transparent deterministic Indian agronomy guidance — not live AI.';
  }
  if (/HTTP 429/i.test(raw)) {
    return 'Rule-Based Fallback Active: Ollama Cloud rate limit reached (HTTP 429). Showing transparent deterministic Indian agronomy guidance — not live AI.';
  }
  const cleanReason = raw.replace(/\s+/g, ' ').slice(0, 140);
  return `Rule-Based Fallback Active: Live Ollama Cloud is temporarily unavailable (${cleanReason}). Showing deterministic Indian agronomy guidance — not live AI.`;
}

function buildVisionUnavailableReason(err: unknown): string {
  const raw = err instanceof Error ? err.message : 'Vision service unavailable';
  if (/HTTP 402/i.test(raw)) {
    return 'Vision AI unavailable: Ollama Cloud returned HTTP 402 (usage credits/plan required). AgriSmart will not fabricate a leaf diagnosis.';
  }
  if (/HTTP 401|HTTP 403/i.test(raw)) {
    return 'Vision AI unavailable: Ollama Cloud rejected the configured API key (HTTP 401/403). AgriSmart will not fabricate a leaf diagnosis.';
  }
  if (/HTTP 400|does not support/i.test(raw)) {
    return `Vision AI unavailable: The configured endpoint/model does not support image input (${raw.slice(0, 100)}).`;
  }
  return `Vision AI unavailable right now (${raw.slice(0, 120)}). Please retry in a moment or consult your local KVK.`;
}

export async function runCropRecommendation(
  input: CropInput
): Promise<CropRecommendationResponse> {
  const cfg = getOllamaConfig();
  if (!cfg.configured) {
    return computeDemoCropRecommendation(input);
  }

  const modelToUse = resolveTextModel(cfg, input.modelOverride);
  const systemPrompt =
    'You are an expert Indian agronomist advising farmers in simple, clear English. Use acres, Celsius, mm rainfall, quintals/acre, INR currency where relevant, and Kharif/Rabi/Zaid seasons. Never invent laboratory soil test data or claim certainty. Return ONLY valid JSON matching the requested schema.';
  const userPrompt = `Recommend the top 3 crops for this farm plot:
- Location: ${input.district}, ${input.state}, India
- Season: ${input.season}, Area: ${input.areaAcres} acres
- Soil: ${input.soilType}, pH ${input.soilPh}, N=${input.nitrogen} P=${input.phosphorus} K=${input.potassium} kg/ha
- Irrigation: ${input.irrigationType}
- Weather: ${input.temperatureC}C, ${input.humidityPct}% humidity, ${input.rainfallMm} mm seasonal rainfall

Return strict JSON:
{
  "summary": "2-sentence plain-language summary",
  "soilHealthNote": "practical note on soil pH and NPK",
  "limitationsNote": "brief honest note about uncertainty and confirming with lab test / local KVK",
  "recommendations": [
    {
      "cropName": "string",
      "localName": "string",
      "suitabilityScore": 85,
      "expectedYieldQuintalsPerAcre": 16.5,
      "waterNeed": "Low|Moderate|High",
      "sowingWindow": "string",
      "durationDays": "string",
      "suitableConditions": "pH, temp, soil summary",
      "whyItFits": "short clear reason",
      "fertilizerTip": "practical fertilizer advice",
      "irrigationGuidance": "practical irrigation schedule"
    }
  ]
}`;

  try {
    const { content: raw, modelUsed } = await callOllamaChat(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      { model: modelToUse, expectJson: true }
    );

    const parsed = extractJsonObject<Omit<CropRecommendationResponse, 'source' | 'model'>>(raw);
    if (!Array.isArray(parsed.recommendations) || parsed.recommendations.length === 0) {
      throw new Error('Ollama response did not include crop recommendations.');
    }

    return {
      source: 'LIVE_OLLAMA',
      model: modelUsed,
      summary: String(parsed.summary || ''),
      soilHealthNote: String(parsed.soilHealthNote || ''),
      limitationsNote: String(parsed.limitationsNote || CROP_LIMITATIONS_DISCLAIMER),
      recommendations: parsed.recommendations.slice(0, 3),
    };
  } catch (err) {
    return {
      ...computeDemoCropRecommendation(input),
      notice: buildRuleBaselineNotice(err),
    };
  }
}

export async function runDiseaseDetection(
  input: DiseaseInput
): Promise<DiseaseDetectionResponse> {
  const cfg = getOllamaConfig();
  if (!cfg.configured) {
    return computeDiseaseUnavailableResponse(
      input,
      'Llama 3.2 Vision is not configured on the server (OLLAMA_API_KEY missing). AgriSmart never fabricates leaf disease results when Vision AI is unavailable.'
    );
  }

  const cleanBase64 = input.imageBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');

  const systemPrompt =
    'You are an Indian plant pathologist helping farmers inspect crop leaf photos in simple, actionable language. Be honest about uncertainty if the image is blurry or ambiguous. Return ONLY valid JSON.';
  const userPrompt = `Inspect this plant leaf photo carefully.
Crop hint: ${input.cropName || 'Unknown crop'}
Farmer symptom note: ${input.symptomsNote || 'None provided'}
Region/Season: ${input.district || 'India'} (${input.season || 'Current season'})

Return strict JSON:
{
  "diseaseName": "string",
  "scientificName": "string",
  "affectedCrop": "identified plant/crop",
  "severity": "normal|moderate|high",
  "confidenceLabel": "High|Medium|Low",
  "uncertaintyNote": "brief note on visual uncertainty and when to consult KVK",
  "plainExplanation": "simple farmer-friendly explanation",
  "visibleSymptoms": ["symptom 1", "symptom 2"],
  "organicTreatments": ["organic step 1", "organic step 2"],
  "chemicalTreatments": ["chemical option with safety note"],
  "preventionSteps": ["prevention 1", "prevention 2"],
  "followUpMonitoring": ["monitoring advice 1", "monitoring advice 2"],
  "urgentAction": "single most important next step"
}`;

  try {
    const { content: raw, modelUsed } = await callOllamaChat(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt, images: [cleanBase64] },
      ],
      { model: cfg.visionModel, expectJson: true, isVision: true }
    );

    const parsed = extractJsonObject<Omit<DiseaseDetectionResponse, 'available' | 'source' | 'model'>>(raw);
    return {
      available: true,
      source: 'LIVE_OLLAMA',
      model: modelUsed,
      diseaseName: String(parsed.diseaseName || 'Leaf Condition Identified'),
      scientificName: String(parsed.scientificName || 'Unspecified'),
      affectedCrop: String(parsed.affectedCrop || input.cropName || 'Crop Leaf'),
      severity: parsed.severity === 'high' || parsed.severity === 'moderate' ? parsed.severity : 'normal',
      confidenceLabel: String(parsed.confidenceLabel || 'Medium'),
      uncertaintyNote: String(
        parsed.uncertaintyNote ||
          'Visual inspection from a single photo cannot confirm internal or soil-borne pathogens. Confirm with a local KVK specialist before heavy chemical application.'
      ),
      plainExplanation: String(parsed.plainExplanation || ''),
      visibleSymptoms: Array.isArray(parsed.visibleSymptoms) ? parsed.visibleSymptoms.slice(0, 5) : [],
      organicTreatments: Array.isArray(parsed.organicTreatments) ? parsed.organicTreatments.slice(0, 5) : [],
      chemicalTreatments: Array.isArray(parsed.chemicalTreatments) ? parsed.chemicalTreatments.slice(0, 4) : [],
      preventionSteps: Array.isArray(parsed.preventionSteps) ? parsed.preventionSteps.slice(0, 5) : [],
      followUpMonitoring: Array.isArray(parsed.followUpMonitoring)
        ? parsed.followUpMonitoring.slice(0, 4)
        : ['Re-inspect treated rows after 48–72 hours for spread or new lesions.'],
      urgentAction: String(parsed.urgentAction || 'Consult your local KVK officer if spread continues.'),
    };
  } catch (err) {
    return computeDiseaseUnavailableResponse(input, buildVisionUnavailableReason(err));
  }
}

export async function runYieldPrediction(input: YieldInput): Promise<YieldPredictionResponse> {
  const cfg = getOllamaConfig();
  if (!cfg.configured) {
    return computeDemoYieldPrediction(input);
  }

  const modelToUse = resolveTextModel(cfg, input.modelOverride);
  const historicalLine =
    typeof input.previousHarvestQuintalsPerAcre === 'number' && input.previousHarvestQuintalsPerAcre > 0
      ? `- Previous Actual Harvest Record: ${input.previousHarvestQuintalsPerAcre} qtl/acre (${input.previousHarvestNotes || 'farmer log'})`
      : '- Previous Actual Harvest Record: Not provided';

  const systemPrompt =
    'You are an Indian agricultural economist estimating realistic future crop yields in quintals/acre, kg, and metric tonnes. Clearly distinguish historical actual production from future estimates. Return ONLY valid JSON.';
  const userPrompt = `Estimate future harvest yield for:
- Crop: ${input.cropName}, Area: ${input.areaAcres} acres, Season: ${input.season}, District: ${input.district}
- Soil: ${input.soilType}, pH ${input.soilPh}, NPK=${input.nitrogen}-${input.phosphorus}-${input.potassium}
- Irrigation: ${input.irrigationType}, Expected Rainfall: ${input.expectedRainfallMm} mm, Fertilizer: ${input.fertilizerLevel}
${historicalLine}

Return strict JSON:
{
  "predictedQuintalsPerAcre": 15.5,
  "predictedTotalQuintals": 46.5,
  "predictedTotalTonnes": 4.65,
  "lowRangeQuintals": 40.0,
  "highRangeQuintals": 52.0,
  "outlook": "Favorable|Moderate|At Risk",
  "summary": "2-sentence farmer-friendly summary",
  "uncertaintyNote": "honest statement on forecast uncertainty",
  "influencingFactors": ["factor 1", "factor 2"],
  "riskIndicators": ["risk 1"],
  "limitingFactors": ["limiting factor 1"],
  "improvementActions": ["action 1", "action 2"]
}`;

  try {
    const { content: raw, modelUsed } = await callOllamaChat(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      { model: modelToUse, expectJson: true }
    );

    const parsed = extractJsonObject<
      Omit<
        YieldPredictionResponse,
        'source' | 'model' | 'cropName' | 'areaAcres' | 'predictedKgPerAcre' | 'predictedTotalKg'
      >
    >(raw);
    const perAcre = Number(parsed.predictedQuintalsPerAcre) || 12;
    const totalQ = Number(parsed.predictedTotalQuintals) || Number((perAcre * input.areaAcres).toFixed(1));
    const historicalPerAcre =
      typeof input.previousHarvestQuintalsPerAcre === 'number' && input.previousHarvestQuintalsPerAcre > 0
        ? Number(input.previousHarvestQuintalsPerAcre.toFixed(1))
        : undefined;

    return {
      source: 'LIVE_OLLAMA',
      model: modelUsed,
      cropName: input.cropName,
      areaAcres: input.areaAcres,
      predictedQuintalsPerAcre: perAcre,
      predictedKgPerAcre: Math.round(perAcre * 100),
      predictedTotalQuintals: totalQ,
      predictedTotalKg: Math.round(totalQ * 100),
      predictedTotalTonnes: Number(parsed.predictedTotalTonnes) || Number((totalQ / 10).toFixed(2)),
      lowRangeQuintals: Number(parsed.lowRangeQuintals) || Number((totalQ * 0.88).toFixed(1)),
      highRangeQuintals: Number(parsed.highRangeQuintals) || Number((totalQ * 1.12).toFixed(1)),
      ...(historicalPerAcre !== undefined
        ? {
            historicalQuintalsPerAcre: historicalPerAcre,
            historicalTotalQuintals: Number((historicalPerAcre * input.areaAcres).toFixed(1)),
          }
        : {}),
      outlook:
        parsed.outlook === 'Favorable' || parsed.outlook === 'At Risk' ? parsed.outlook : 'Moderate',
      summary: String(parsed.summary || ''),
      uncertaintyNote: String(
        parsed.uncertaintyNote ||
          'Estimated future output carries weather, pest, and market variability and differs from recorded past harvests.'
      ),
      influencingFactors: Array.isArray(parsed.influencingFactors)
        ? parsed.influencingFactors.slice(0, 5)
        : [],
      riskIndicators: Array.isArray(parsed.riskIndicators) ? parsed.riskIndicators.slice(0, 4) : [],
      limitingFactors: Array.isArray(parsed.limitingFactors) ? parsed.limitingFactors.slice(0, 5) : [],
      improvementActions: Array.isArray(parsed.improvementActions) ? parsed.improvementActions.slice(0, 5) : [],
    };
  } catch (err) {
    return {
      ...computeDemoYieldPrediction(input),
      notice: buildRuleBaselineNotice(err),
    };
  }
}

export async function runDecisionEngine(input: DecisionInput): Promise<DecisionPlanResponse> {
  const cfg = getOllamaConfig();
  if (!cfg.configured) {
    return computeDemoDecisionPlan(input);
  }

  const modelToUse = resolveTextModel(cfg, input.modelOverride);
  const systemPrompt =
    'You are AgriSmart Decision Engine, a practical Indian farm advisor turning soil, weather, yield, activity history, and crop health signals into a clear 7-day action plan with explicit reasoning. Never claim artificial certainty. Return ONLY valid JSON.';
  const userPrompt = `Create a unified 7-day farm decision plan:
- Farm: ${input.farm.name}, ${input.farm.areaAcres} acres, ${input.farm.district}, ${input.farm.state}
- Season: ${input.farm.season}, Crop: ${input.farm.currentCrop || 'Upcoming sowing'}
- Soil: ${input.farm.soilType}, pH ${input.farm.soilPh}, NPK=${input.farm.nitrogen}-${input.farm.phosphorus}-${input.farm.potassium}, Irrigation=${input.farm.irrigationType}
- Weather (${input.weatherSource}): ${input.weatherSummary}
- Recent disease notes: ${input.recentDiseaseNote || 'None'}
- Recent yield estimate: ${input.recentYieldNote || 'Not run yet'}
- Recent farm activities: ${input.recentActivitiesNote || 'None logged'}
- Farmer goal: ${input.farmerGoal || 'Healthy harvest'}

Return strict JSON:
{
  "planTitle": "string",
  "executiveSummary": "2-sentence plain summary",
  "uncertaintyNote": "honest disclaimer on limits of remote advisory",
  "riskLevel": "normal|moderate|high",
  "riskIndicators": ["risk 1", "risk 2"],
  "actionBlocks": [
    { "area": "Irrigation Plan", "priority": "Immediate|This Week|Monitor", "headline": "string", "reasoning": "why this action is recommended", "steps": ["step 1", "step 2"] },
    { "area": "Fertilizer & Soil", "priority": "Immediate|This Week|Monitor", "headline": "string", "reasoning": "why this action is recommended", "steps": ["step 1", "step 2"] },
    { "area": "Pest & Disease Watch", "priority": "Immediate|This Week|Monitor", "headline": "string", "reasoning": "why this action is recommended", "steps": ["step 1", "step 2"] },
    { "area": "Harvest & Market", "priority": "Immediate|This Week|Monitor", "headline": "string", "reasoning": "why this action is recommended", "steps": ["step 1", "step 2"] }
  ],
  "sevenDaySchedule": [
    { "day": "Day 1", "task": "string" }
  ]
}`;

  try {
    const { content: raw, modelUsed } = await callOllamaChat(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      { model: modelToUse, expectJson: true }
    );

    const parsed = extractJsonObject<Omit<DecisionPlanResponse, 'source' | 'model'>>(raw);
    return {
      source: 'LIVE_OLLAMA',
      model: modelUsed,
      planTitle: String(parsed.planTitle || `7-Day Field Plan — ${input.farm.name}`),
      executiveSummary: String(parsed.executiveSummary || ''),
      uncertaintyNote: String(
        parsed.uncertaintyNote ||
          'Advisory combines your entered plot parameters and weather forecast; verify field conditions before spraying or fertilizing.'
      ),
      riskLevel: parsed.riskLevel === 'high' || parsed.riskLevel === 'moderate' ? parsed.riskLevel : 'normal',
      riskIndicators: Array.isArray(parsed.riskIndicators) ? parsed.riskIndicators.slice(0, 5) : [],
      actionBlocks: Array.isArray(parsed.actionBlocks)
        ? parsed.actionBlocks.slice(0, 4).map((b) => ({
            ...b,
            evidenceTag: b.evidenceTag || 'AI / Rule Advisory',
          }))
        : [],
      sevenDaySchedule: Array.isArray(parsed.sevenDaySchedule) ? parsed.sevenDaySchedule.slice(0, 7) : [],
    };
  } catch (err) {
    return {
      ...computeDemoDecisionPlan(input),
      notice: buildRuleBaselineNotice(err),
    };
  }
}

export async function runAgriBotChat(input: ChatRequestInput): Promise<ChatResponse> {
  const cfg = getOllamaConfig();
  if (!cfg.configured) {
    return computeDemoAgriBotReply(input);
  }

  const modelToUse = resolveTextModel(cfg, input.modelOverride);
  const lang = input.language || 'English';
  const ctx = input.farmContext;
  const farmContextLine = ctx
    ? `Active farm context: ${ctx.name} (${ctx.areaAcres} acres in ${ctx.district}, ${ctx.state}; ${ctx.soilType} soil, pH ${ctx.soilPh}; ${ctx.irrigationType}; ${ctx.season} season; current crop: ${ctx.currentCrop || 'not set'}).`
    : 'No specific farm plot selected.';

  const langInstruction =
    lang === 'Hindi'
      ? 'Respond in simple, farmer-friendly Hindi (Devanagari script).'
      : lang === 'Gujarati'
        ? 'Respond in simple, farmer-friendly Gujarati (ગુજરાતી script).'
        : 'Respond in simple, clear English.';

  const messages: OllamaChatMessage[] = [
    {
      role: 'system',
      content: `You are AgriBot, a helpful, plain-speaking Indian agricultural advisor. ${langInstruction} Give concise, practical, farmer-friendly answers using acres, Celsius, mm, quintals/acre, and INR where relevant. Never invent live weather numbers or present uncertain chemical/medical advice as guaranteed facts; remind farmers to verify chemical dosages with their local KVK when appropriate. ${farmContextLine}`,
    },
    ...input.history.slice(-8).map((turn) => ({
      role: turn.sender === 'user' ? ('user' as const) : ('assistant' as const),
      content: turn.content.slice(0, 1500),
    })),
    { role: 'user', content: input.message.slice(0, 2000) },
  ];

  try {
    const { content: reply, modelUsed } = await callOllamaChat(messages, {
      model: modelToUse,
      expectJson: false,
    });
    return {
      source: 'LIVE_OLLAMA',
      model: modelUsed,
      reply: reply.trim(),
    };
  } catch (err) {
    return {
      ...computeDemoAgriBotReply(input),
      notice: buildRuleBaselineNotice(err),
    };
  }
}
