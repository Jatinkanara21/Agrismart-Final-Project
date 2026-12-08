import { auth } from './firebase';
import {
  computeDemoAgriBotReply,
  computeDemoCropRecommendation,
  computeDemoDecisionPlan,
  computeDemoDiseaseDiagnosis,
  computeDemoYieldPrediction,
} from '../utils/agronomy';
import { DEFAULT_INDIAN_CROP_CATALOG } from '../utils/cropCatalogData';
import { fetchOpenMeteoForecast, fetchOpenMeteoGeocode } from '../utils/openMeteo';
import type {
  AdminTelemetryResponse,
  ChatRequestInput,
  ChatResponse,
  CropCatalogEntry,
  CropInput,
  CropRecommendationResponse,
  DecisionInput,
  DecisionPlanResponse,
  DiseaseDetectionResponse,
  DiseaseInput,
  GeocodeResult,
  SystemStatusResponse,
  WeatherReport,
  YieldInput,
  YieldPredictionResponse,
} from '../types/agrismart';

const API_BASE = ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL || '').replace(/\/+$/, '');

function isStaticHostingWithoutBackend(): boolean {
  if (API_BASE) return false;
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return host.endsWith('.github.io') || host.endsWith('.web.app') || host.endsWith('.firebaseapp.com');
}

let detectedStaticBackend = false;

function resolveApiUrl(path: string): string {
  return API_BASE ? `${API_BASE}${path}` : path;
}

class StaticBackendUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StaticBackendUnavailableError';
  }
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const currentUser = auth?.currentUser;
  if (!currentUser) return {};
  try {
    const token = await currentUser.getIdToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

async function apiFetch<T>(
  path: string,
  options?: RequestInit,
  timeoutMs = 32000,
  allowStatusCodes: number[] = []
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const authHeaders = await getAuthHeaders();
    const res = await fetch(resolveApiUrl(path), {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
        ...(options?.headers || {}),
      },
      signal: controller.signal,
    });

    const rawText = await res.text().catch(() => '');
    let data: Record<string, unknown> | null = null;
    if (rawText) {
      try {
        data = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        data = null;
      }
    }

    if (res.status === 404 || (!res.ok && data === null)) {
      throw new StaticBackendUnavailableError(`Backend endpoint unavailable (HTTP ${res.status}).`);
    }

    if (!res.ok && !allowStatusCodes.includes(res.status)) {
      const msg =
        typeof data?.error === 'string' && data.error
          ? data.error
          : `Request failed (HTTP ${res.status}).`;
      throw new Error(msg);
    }

    if (data === null) {
      throw new StaticBackendUnavailableError('Non-JSON response received from static host.');
    }
    return data as T;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('The request took too long to finish. Please try again.');
    }
    if (err instanceof TypeError) {
      throw new StaticBackendUnavailableError('Backend server unreachable from static frontend.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function withStaticFallback<T>(fn: () => Promise<T>, fallback: () => Promise<T> | T): Promise<T> {
  if (detectedStaticBackend || isStaticHostingWithoutBackend()) {
    return await fallback();
  }
  try {
    return await fn();
  } catch (err) {
    if (err instanceof StaticBackendUnavailableError) {
      detectedStaticBackend = true;
      return await fallback();
    }
    throw err;
  }
}

export const apiClient = {
  getStatus: () =>
    withStaticFallback<SystemStatusResponse>(
      () => apiFetch<SystemStatusResponse>('/api/health', undefined, 8000),
      () => ({
        status: 'ok',
        ollamaConfigured: false,
        ollamaHost: 'github-pages-static',
        textModel: 'llama3.2',
        alternativeTextModel: 'qwen2.5',
        visionModel: 'llama3.2-vision',
        weatherProvider: 'Open-Meteo Live API (Direct Browser)',
        firebaseConfigPresent: true,
        uptimeSeconds: 0,
        serverTime: new Date().toISOString(),
      })
    ),

  getCrops: (season?: string) =>
    withStaticFallback<{ crops: CropCatalogEntry[] }>(
      () =>
        apiFetch<{ crops: CropCatalogEntry[] }>(
          season ? `/api/crops?season=${encodeURIComponent(season)}` : '/api/crops',
          undefined,
          8000
        ),
      () => ({
        crops: season
          ? DEFAULT_INDIAN_CROP_CATALOG.filter((c) => c.season.toLowerCase() === season.toLowerCase())
          : DEFAULT_INDIAN_CROP_CATALOG,
      })
    ),

  geocode: (query: string) =>
    withStaticFallback<{ results: GeocodeResult[]; source: 'LIVE_OPEN_METEO' | 'DIRECTORY' }>(
      () =>
        apiFetch<{ results: GeocodeResult[]; source: 'LIVE_OPEN_METEO' | 'DIRECTORY' }>(
          `/api/weather/geocode?q=${encodeURIComponent(query)}`,
          undefined,
          12000
        ),
      () => fetchOpenMeteoGeocode(query, 10000)
    ),

  getWeather: (lat: number, lon: number, label: string) =>
    withStaticFallback<WeatherReport>(
      () =>
        apiFetch<WeatherReport>(
          `/api/weather/forecast?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&label=${encodeURIComponent(label)}`,
          undefined,
          14000
        ),
      () => fetchOpenMeteoForecast(lat, lon, label, 12000)
    ),

  recommendCrop: (input: CropInput) =>
    withStaticFallback<CropRecommendationResponse>(
      () =>
        apiFetch<CropRecommendationResponse>('/api/recommendations', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      () => computeDemoCropRecommendation(input)
    ),

  detectDisease: (input: DiseaseInput) =>
    withStaticFallback<DiseaseDetectionResponse>(
      () =>
        apiFetch<DiseaseDetectionResponse>(
          '/api/disease',
          {
            method: 'POST',
            body: JSON.stringify(input),
          },
          34000,
          [503]
        ),
      () => computeDemoDiseaseDiagnosis(input)
    ),

  predictYield: (input: YieldInput) =>
    withStaticFallback<YieldPredictionResponse>(
      () =>
        apiFetch<YieldPredictionResponse>('/api/yield', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      () => computeDemoYieldPrediction(input)
    ),

  generateDecisionPlan: (input: DecisionInput) =>
    withStaticFallback<DecisionPlanResponse>(
      () =>
        apiFetch<DecisionPlanResponse>('/api/decision-engine', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      () => computeDemoDecisionPlan(input)
    ),

  chatAgriBot: (input: ChatRequestInput) =>
    withStaticFallback<ChatResponse>(
      () =>
        apiFetch<ChatResponse>('/api/chat', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      () => computeDemoAgriBotReply(input)
    ),

  getAdminHealth: () => apiFetch<AdminTelemetryResponse>('/api/admin/health', undefined, 10000),
};
