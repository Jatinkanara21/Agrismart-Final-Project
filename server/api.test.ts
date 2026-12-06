import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { createApp } from '../server.ts';
import { verifyFirebaseIdToken } from './security.ts';

function base64UrlEncode(buf: Buffer | string): string {
  const raw = typeof buf === 'string' ? Buffer.from(buf, 'utf8') : buf;
  return raw.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function signTestJwt(
  payload: Record<string, unknown>,
  privateKey: string,
  kid = 'test-kid-1'
): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', kid }));
  const body = base64UrlEncode(JSON.stringify(payload));
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${header}.${body}`);
  signer.end();
  const sig = base64UrlEncode(signer.sign(privateKey));
  return `${header}.${body}.${sig}`;
}

test('verifyFirebaseIdToken validates RSA signature, audience, issuer, and expiry', async () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const pubPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const privPem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
  const now = Math.floor(Date.now() / 1000);

  const validToken = signTestJwt(
    {
      aud: 'test-project',
      iss: 'https://securetoken.google.com/test-project',
      sub: 'farmer_uid_123',
      email: 'farmer@example.com',
      email_verified: true,
      iat: now - 10,
      exp: now + 3600,
    },
    privPem
  );

  const verified = await verifyFirebaseIdToken(validToken, {
    projectId: 'test-project',
    certsOverride: { 'test-kid-1': pubPem },
  });
  assert.equal(verified.uid, 'farmer_uid_123');
  assert.equal(verified.emailVerified, true);

  const expiredToken = signTestJwt(
    {
      aud: 'test-project',
      iss: 'https://securetoken.google.com/test-project',
      sub: 'farmer_uid_123',
      iat: now - 7200,
      exp: now - 10,
    },
    privPem
  );
  await assert.rejects(
    () =>
      verifyFirebaseIdToken(expiredToken, {
        projectId: 'test-project',
        certsOverride: { 'test-kid-1': pubPem },
      }),
    /expired/i
  );
});

test('Express API endpoints enforce validation, auth, honest AI fallback/unavailability, and 404 JSON', async () => {
  process.env.NODE_ENV = 'test';
  const prevKey = process.env.OLLAMA_API_KEY;
  delete process.env.OLLAMA_API_KEY;

  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    // 1. Health & Status
    const statusRes = await fetch(`${baseUrl}/api/status`);
    assert.equal(statusRes.status, 200);
    const statusJson = (await statusRes.json()) as Record<string, unknown>;
    assert.equal(statusJson.status, 'ok');
    assert.equal(statusJson.textModel, 'llama3.2');
    assert.equal(statusJson.alternativeTextModel, 'qwen2.5');
    assert.equal(statusJson.visionModel, 'llama3.2-vision');

    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);

    // 2. Crop validation & execution
    const badCrop = await fetch(`${baseUrl}/api/crop`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nitrogen: -5, soilPh: 15 }),
    });
    assert.equal(badCrop.status, 400);

    const goodCrop = await fetch(`${baseUrl}/api/crop`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nitrogen: 80,
        phosphorus: 40,
        potassium: 50,
        soilPh: 7.0,
        temperatureC: 29,
        rainfallMm: 800,
        humidityPct: 70,
        areaAcres: 2.5,
        soilType: 'Alluvial',
        irrigationType: 'Canal',
        season: 'Kharif',
        district: 'Anand',
        state: 'Gujarat',
      }),
    });
    assert.equal(goodCrop.status, 200);
    const cropData = (await goodCrop.json()) as { source: string; recommendations: unknown[] };
    assert.equal(cropData.source, 'RULE_BASELINE');
    assert.equal(cropData.recommendations.length, 3);

    // 3. Disease returns honest 503 unavailable when OLLAMA_API_KEY is unset
    const disRes = await fetch(`${baseUrl}/api/disease`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageBase64: 'AAAA',
        mimeType: 'image/png',
        fileName: 'leaf.png',
        cropName: 'Tomato',
      }),
    });
    assert.equal(disRes.status, 503);
    const disData = (await disRes.json()) as { available: boolean; source: string };
    assert.equal(disData.available, false);
    assert.equal(disData.source, 'UNAVAILABLE');

    // 4. Yield & Chat & Decision
    const yieldRes = await fetch(`${baseUrl}/api/yield`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cropName: 'Wheat',
        areaAcres: 2,
        soilPh: 7.0,
        expectedRainfallMm: 120,
      }),
    });
    assert.equal(yieldRes.status, 200);

    const chatRes = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'यूरिया कब डालें?', language: 'Hindi', history: [] }),
    });
    assert.equal(chatRes.status, 200);

    const decRes = await fetch(`${baseUrl}/api/decision`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        farm: {
          name: 'Test Plot',
          district: 'Anand',
          state: 'Gujarat',
          areaAcres: 2,
          soilType: 'Alluvial',
          irrigationType: 'Canal',
          season: 'Kharif',
          nitrogen: 75,
          phosphorus: 40,
          potassium: 50,
          soilPh: 7.0,
        },
        weatherSummary: '31C clear',
        weatherSource: 'LIVE_OPEN_METEO',
        recentDiseaseNote: 'None',
        farmerGoal: 'Good yield',
      }),
    });
    assert.equal(decRes.status, 200);

    // 5. Protected endpoints reject unauthenticated requests
    const farmsUnauth = await fetch(`${baseUrl}/api/farms`);
    assert.equal(farmsUnauth.status, 401);

    const adminUnauth = await fetch(`${baseUrl}/api/admin/health`);
    assert.equal(adminUnauth.status, 401);

    const authMeUnauth = await fetch(`${baseUrl}/api/auth/me`);
    assert.equal(authMeUnauth.status, 401);

    const profileUnauth = await fetch(`${baseUrl}/api/farmers/profile`);
    assert.equal(profileUnauth.status, 401);

    const notificationsUnauth = await fetch(`${baseUrl}/api/notifications`);
    assert.equal(notificationsUnauth.status, 401);

    const reportsUnauth = await fetch(`${baseUrl}/api/admin/reports`);
    assert.equal(reportsUnauth.status, 401);

    // 6. Crop catalog & rebuilt recommendation / decision-engine endpoints
    const cropsRes = await fetch(`${baseUrl}/api/crops`);
    assert.equal(cropsRes.status, 200);
    const cropsBody = (await cropsRes.json()) as { crops: Array<{ id: string; cropName: string }> };
    assert.ok(Array.isArray(cropsBody.crops) && cropsBody.crops.length >= 6);

    const recRes = await fetch(`${baseUrl}/api/recommendations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        state: 'Gujarat',
        district: 'Anand',
        soilType: 'Alluvial',
        soilPh: 7.0,
        nitrogen: 75,
        phosphorus: 50,
        potassium: 55,
        temperatureC: 29,
        humidityPct: 72,
        rainfallMm: 850,
        areaAcres: 4,
        season: 'Kharif',
        irrigationType: 'Canal',
      }),
    });
    assert.equal(recRes.status, 200);
    const recBody = (await recRes.json()) as { source: string; recommendations: unknown[] };
    assert.equal(recBody.source, 'RULE_BASELINE');
    assert.ok(Array.isArray(recBody.recommendations) && recBody.recommendations.length > 0);

    const decisionRes = await fetch(`${baseUrl}/api/decision-engine`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        farm: {
          name: 'Anand Plot',
          state: 'Gujarat',
          district: 'Anand',
          soilType: 'Alluvial',
          soilPh: 7.0,
          nitrogen: 75,
          phosphorus: 50,
          potassium: 55,
          season: 'Kharif',
          irrigationType: 'Canal',
          areaAcres: 4,
          currentCrop: 'Rice (Paddy)',
        },
      }),
    });
    assert.equal(decisionRes.status, 200);
    const decisionBody = (await decisionRes.json()) as {
      source: string;
      actionBlocks: Array<{ evidenceTag?: string }>;
    };
    assert.equal(decisionBody.source, 'RULE_BASELINE');
    assert.ok(Array.isArray(decisionBody.actionBlocks) && decisionBody.actionBlocks.length > 0);
    assert.ok(decisionBody.actionBlocks[0].evidenceTag);

    // 7. Unknown API route returns 404 JSON
    const missing = await fetch(`${baseUrl}/api/does-not-exist`);
    assert.equal(missing.status, 404);
  } finally {
    if (prevKey !== undefined) process.env.OLLAMA_API_KEY = prevKey;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
