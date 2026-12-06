import { getFirebaseServerConfig } from './security.ts';
import type { FarmPlot, UserProfile } from '../src/types/agrismart.ts';
import { sanitizeString, VALID_ID_REGEX } from '../src/utils/agronomy.ts';

type FirestoreValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { timestampValue: string }
  | { nullValue: null }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } };

interface FirestoreDocument {
  name?: string;
  fields?: Record<string, FirestoreValue>;
  createTime?: string;
  updateTime?: string;
}

function getBaseFirestoreUrl(): string {
  const { projectId, databaseId } = getFirebaseServerConfig();
  if (!projectId) {
    throw new Error('Firebase project ID is not configured on the server.');
  }
  const dbId = encodeURIComponent(databaseId || '(default)');
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${dbId}/documents`;
}

function fromFirestoreValue(val: FirestoreValue | undefined): unknown {
  if (!val) return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return val.booleanValue;
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) return (val.arrayValue.values || []).map((v) => fromFirestoreValue(v));
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields || {})) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

function toFirestoreValue(val: unknown): FirestoreValue {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'string') return { stringValue: val };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => toFirestoreValue(item)) } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, FirestoreValue> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) fields[k] = toFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function docToObject(doc: FirestoreDocument): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(doc.fields || {})) {
    out[k] = fromFirestoreValue(v);
  }
  return out;
}

async function firestoreFetch(
  url: string,
  token: string,
  init?: RequestInit
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    return await fetch(url, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...(init?.headers || {}),
      },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function listUserFarmsFromFirestore(uid: string, token: string): Promise<FarmPlot[]> {
  const baseUrl = getBaseFirestoreUrl();
  const res = await firestoreFetch(`${baseUrl}:runQuery`, token, {
    method: 'POST',
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'farms' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'ownerId' },
            op: 'EQUAL',
            value: { stringValue: uid },
          },
        },
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Firestore query failed (HTTP ${res.status}): ${errText.slice(0, 160)}`);
  }

  const rows = (await res.json()) as Array<{ document?: FirestoreDocument }>;
  return rows
    .filter((r) => Boolean(r.document))
    .map((r) => docToObject(r.document!) as unknown as FarmPlot)
    .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
}

export async function getFarmFromFirestore(farmId: string, token: string): Promise<FarmPlot | null> {
  if (!VALID_ID_REGEX.test(farmId)) {
    throw new Error('Invalid farm ID format.');
  }
  const baseUrl = getBaseFirestoreUrl();
  const res = await firestoreFetch(`${baseUrl}/farms/${encodeURIComponent(farmId)}`, token);
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Unable to read farm plot (HTTP ${res.status}).`);
  }
  const doc = (await res.json()) as FirestoreDocument;
  return docToObject(doc) as unknown as FarmPlot;
}

export async function createFarmInFirestore(
  farm: FarmPlot,
  token: string
): Promise<FarmPlot> {
  if (!VALID_ID_REGEX.test(farm.id)) {
    throw new Error('Invalid farm ID format.');
  }
  const baseUrl = getBaseFirestoreUrl();
  const nowIso = new Date().toISOString();
  const fields: Record<string, FirestoreValue> = {
    id: { stringValue: farm.id },
    ownerId: { stringValue: farm.ownerId },
    name: { stringValue: sanitizeString(farm.name, 100) },
    district: { stringValue: sanitizeString(farm.district, 80) },
    state: { stringValue: sanitizeString(farm.state, 80) },
    latitude: { doubleValue: Number(farm.latitude) },
    longitude: { doubleValue: Number(farm.longitude) },
    areaAcres: { doubleValue: Number(farm.areaAcres) },
    soilType: { stringValue: farm.soilType },
    irrigationType: { stringValue: farm.irrigationType },
    season: { stringValue: farm.season },
    currentCrop: { stringValue: sanitizeString(farm.currentCrop ?? '', 80) },
    nitrogen: { doubleValue: Number(farm.nitrogen) },
    phosphorus: { doubleValue: Number(farm.phosphorus) },
    potassium: { doubleValue: Number(farm.potassium) },
    soilPh: { doubleValue: Number(farm.soilPh) },
    createdAt: { timestampValue: nowIso },
    updatedAt: { timestampValue: nowIso },
  };
  if (farm.sowingDate) fields.sowingDate = { stringValue: sanitizeString(farm.sowingDate, 30) };
  if (farm.expectedHarvestDate) {
    fields.expectedHarvestDate = { stringValue: sanitizeString(farm.expectedHarvestDate, 30) };
  }
  if (farm.soilTestDate) fields.soilTestDate = { stringValue: sanitizeString(farm.soilTestDate, 30) };
  if (farm.soilTestLab) fields.soilTestLab = { stringValue: sanitizeString(farm.soilTestLab, 100) };
  if (farm.lastIrrigationDate) {
    fields.lastIrrigationDate = { stringValue: sanitizeString(farm.lastIrrigationDate, 30) };
  }
  if (farm.lastFertilizerNote) {
    fields.lastFertilizerNote = { stringValue: sanitizeString(farm.lastFertilizerNote, 160) };
  }
  if (Array.isArray(farm.previousHarvests) && farm.previousHarvests.length > 0) {
    fields.previousHarvests = toFirestoreValue(farm.previousHarvests);
  }

  const res = await firestoreFetch(
    `${baseUrl}/farms?documentId=${encodeURIComponent(farm.id)}`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({ fields }),
    }
  );
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Unable to save farm plot (HTTP ${res.status}): ${errText.slice(0, 160)}`);
  }
  return { ...farm, createdAt: nowIso, updatedAt: nowIso };
}

export async function deleteFarmFromFirestore(farmId: string, token: string): Promise<void> {
  if (!VALID_ID_REGEX.test(farmId)) {
    throw new Error('Invalid farm ID format.');
  }
  const baseUrl = getBaseFirestoreUrl();
  const res = await firestoreFetch(`${baseUrl}/farms/${encodeURIComponent(farmId)}`, token, {
    method: 'DELETE',
  });
  if (!res.ok && res.status !== 404) {
    throw new Error(`Unable to delete farm plot (HTTP ${res.status}).`);
  }
}

export async function listCollectionForAdmin<T>(
  collectionId:
    | 'users'
    | 'farms'
    | 'crops'
    | 'analyses'
    | 'crop_recommendations'
    | 'disease_detections'
    | 'yield_predictions'
    | 'notifications'
    | 'admin_logs',
  token: string,
  pageSize = 100
): Promise<T[]> {
  const baseUrl = getBaseFirestoreUrl();
  const res = await firestoreFetch(
    `${baseUrl}/${encodeURIComponent(collectionId)}?pageSize=${pageSize}`,
    token
  );
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Admin query on ${collectionId} failed (HTTP ${res.status}): ${errText.slice(0, 160)}`);
  }
  const data = (await res.json()) as { documents?: FirestoreDocument[] };
  return (data.documents || []).map((d) => docToObject(d) as unknown as T);
}

export async function getAdminStatsSummary(token: string): Promise<{
  totalFarmers: number;
  totalExperts: number;
  totalAdmins: number;
  totalFarms: number;
  totalAcres: number;
  totalAnalyses: number;
  cropAnalyses: number;
  diseaseAnalyses: number;
  yieldAnalyses: number;
  decisionAnalyses: number;
  users: UserProfile[];
}> {
  const [users, farms, cropRecs, diseaseDetects, yieldPreds, legacyAnalyses] = await Promise.all([
    listCollectionForAdmin<UserProfile>('users', token, 200),
    listCollectionForAdmin<FarmPlot>('farms', token, 200),
    listCollectionForAdmin<{ moduleType?: string }>('crop_recommendations', token, 200).catch(() => []),
    listCollectionForAdmin<{ moduleType?: string }>('disease_detections', token, 200).catch(() => []),
    listCollectionForAdmin<{ moduleType?: string }>('yield_predictions', token, 200).catch(() => []),
    listCollectionForAdmin<{ moduleType?: string }>('analyses', token, 200).catch(() => []),
  ]);

  const totalAcres = farms.reduce((sum, f) => sum + Number(f.areaAcres || 0), 0);
  const totalAdmins = users.filter((u) => u.role === 'admin').length;
  const totalExperts = users.filter((u) => u.role === 'expert').length;

  const cropAnalyses =
    cropRecs.length + legacyAnalyses.filter((a) => a.moduleType === 'crop').length;
  const diseaseAnalyses =
    diseaseDetects.length + legacyAnalyses.filter((a) => a.moduleType === 'disease').length;
  const yieldAnalyses =
    yieldPreds.length + legacyAnalyses.filter((a) => a.moduleType === 'yield').length;
  const decisionAnalyses = legacyAnalyses.filter((a) => a.moduleType === 'decision').length;

  return {
    totalFarmers: users.filter((u) => u.role === 'farmer').length,
    totalExperts,
    totalAdmins,
    totalFarms: farms.length,
    totalAcres: Number(totalAcres.toFixed(2)),
    totalAnalyses: cropAnalyses + diseaseAnalyses + yieldAnalyses + decisionAnalyses,
    cropAnalyses,
    diseaseAnalyses,
    yieldAnalyses,
    decisionAnalyses,
    users,
  };
}
