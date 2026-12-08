import type { GeocodeResult, WeatherReport } from '../src/types/agrismart.ts';
import { fetchOpenMeteoForecast, fetchOpenMeteoGeocode } from '../src/utils/openMeteo.ts';

const TIMEOUT_MS = Math.min(20000, Math.max(3000, Number(process.env.OPEN_METEO_TIMEOUT_MS) || 10000));

const weatherHealthState: {
  lastStatus: 'ok' | 'error' | 'untested';
  lastCheckedAt: string | null;
  lastError: string | null;
} = {
  lastStatus: 'untested',
  lastCheckedAt: null,
  lastError: null,
};

export function getWeatherHealthStatus() {
  return {
    provider: 'Open-Meteo Live API',
    ...weatherHealthState,
  };
}

export async function geocodeLocation(
  query: string
): Promise<{ results: GeocodeResult[]; source: 'LIVE_OPEN_METEO' | 'DIRECTORY' }> {
  return fetchOpenMeteoGeocode(query, TIMEOUT_MS);
}

export async function fetchLiveWeatherForecast(
  lat: number,
  lon: number,
  locationLabel: string
): Promise<WeatherReport> {
  try {
    const report = await fetchOpenMeteoForecast(lat, lon, locationLabel, TIMEOUT_MS);
    weatherHealthState.lastStatus = 'ok';
    weatherHealthState.lastCheckedAt = report.fetchedAt;
    weatherHealthState.lastError = null;
    return report;
  } catch (err) {
    const message =
      err instanceof Error && err.name === 'AbortError'
        ? `Open-Meteo weather request timed out after ${Math.round(TIMEOUT_MS / 1000)}s.`
        : err instanceof Error
          ? err.message
          : 'Unable to reach Open-Meteo weather service.';
    weatherHealthState.lastStatus = 'error';
    weatherHealthState.lastCheckedAt = new Date().toISOString();
    weatherHealthState.lastError = message;
    throw new Error(message);
  }
}
