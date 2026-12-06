import { auth } from './firebase';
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
  url: string,
  options?: RequestInit,
  timeoutMs = 32000,
  allowStatusCodes: number[] = []
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const authHeaders = await getAuthHeaders();
    const res = await fetch(url, {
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

    if (!res.ok && !allowStatusCodes.includes(res.status)) {
      const msg =
        typeof data?.error === 'string' && data.error
          ? data.error
          : `Request failed (HTTP ${res.status}).`;
      throw new Error(msg);
    }

    if (data === null) {
      throw new Error('The server returned an unexpected non-JSON response. Please retry.');
    }
    return data as T;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('The request took too long to finish. Please try again.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export const apiClient = {
  getStatus: () => apiFetch<SystemStatusResponse>('/api/health', undefined, 8000),

  getCrops: (season?: string) =>
    apiFetch<{ crops: CropCatalogEntry[] }>(
      season ? `/api/crops?season=${encodeURIComponent(season)}` : '/api/crops',
      undefined,
      8000
    ),

  geocode: (query: string) =>
    apiFetch<{ results: GeocodeResult[]; source: 'LIVE_OPEN_METEO' | 'DIRECTORY' }>(
      `/api/weather/geocode?q=${encodeURIComponent(query)}`,
      undefined,
      12000
    ),

  getWeather: (lat: number, lon: number, label: string) =>
    apiFetch<WeatherReport>(
      `/api/weather/forecast?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&label=${encodeURIComponent(label)}`,
      undefined,
      14000
    ),

  recommendCrop: (input: CropInput) =>
    apiFetch<CropRecommendationResponse>('/api/recommendations', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  detectDisease: (input: DiseaseInput) =>
    apiFetch<DiseaseDetectionResponse>(
      '/api/disease',
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
      34000,
      [503]
    ),

  predictYield: (input: YieldInput) =>
    apiFetch<YieldPredictionResponse>('/api/yield', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  generateDecisionPlan: (input: DecisionInput) =>
    apiFetch<DecisionPlanResponse>('/api/decision-engine', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  chatAgriBot: (input: ChatRequestInput) =>
    apiFetch<ChatResponse>('/api/chat', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  getAdminHealth: () => apiFetch<AdminTelemetryResponse>('/api/admin/health', undefined, 10000),
};
