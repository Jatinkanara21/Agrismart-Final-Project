import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import type { ServerErrorLogEntry } from '../src/types/agrismart.ts';

export interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  name?: string;
  token: string;
}

export interface AuthenticatedRequest extends Request {
  user?: VerifiedFirebaseUser;
}

interface FirebaseAppletConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
}

const DEFAULT_ADMIN_EMAIL = 'jatinkanara2006@gmail.com';

export function getFirebaseServerConfig(): { projectId: string; databaseId: string } {
  let fileCfg: FirebaseAppletConfig = {};
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      fileCfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as FirebaseAppletConfig;
    }
  } catch {
    fileCfg = {};
  }
  const projectId = (process.env.FIREBASE_PROJECT_ID || fileCfg.projectId || '').trim();
  const databaseId = (process.env.FIREBASE_DATABASE_ID || fileCfg.firestoreDatabaseId || '(default)').trim();
  return { projectId, databaseId };
}

export function getConfiguredAdminEmails(): string[] {
  const raw = process.env.ADMIN_EMAILS || DEFAULT_ADMIN_EMAIL;
  return raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAuthorizedAdminEmail(email: string, emailVerified: boolean): boolean {
  if (!emailVerified || !email) return false;
  return getConfiguredAdminEmails().includes(email.trim().toLowerCase());
}

// --- Google Public Cert Cache for Firebase ID Token Verification ---
const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  if (cachedCerts && Date.now() < cachedCerts.expiresAt) {
    return cachedCerts.certs;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(FIREBASE_CERTS_URL, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`Unable to fetch Firebase public certificates (HTTP ${res.status}).`);
    }
    const certs = (await res.json()) as Record<string, string>;
    const cc = res.headers.get('cache-control') || '';
    const maxAgeMatch = cc.match(/max-age=(\d+)/i);
    const maxAgeSec = maxAgeMatch ? Math.min(86400, Number(maxAgeMatch[1])) : 3600;
    cachedCerts = { certs, expiresAt: Date.now() + maxAgeSec * 1000 };
    return certs;
  } finally {
    clearTimeout(timer);
  }
}

function base64UrlDecode(segment: string): Buffer {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

export interface TokenVerifierOptions {
  projectId?: string;
  certsOverride?: Record<string, string>;
}

export async function verifyFirebaseIdToken(
  idToken: string,
  options?: TokenVerifierOptions
): Promise<VerifiedFirebaseUser> {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed authentication token.');
  }

  const [headerB64, payloadB64, sigB64] = parts;
  let header: { alg?: string; kid?: string };
  let payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
    name?: string;
  };

  try {
    header = JSON.parse(base64UrlDecode(headerB64).toString('utf8'));
    payload = JSON.parse(base64UrlDecode(payloadB64).toString('utf8'));
  } catch {
    throw new Error('Invalid authentication token encoding.');
  }

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported authentication token algorithm.');
  }

  const projectId = options?.projectId ?? getFirebaseServerConfig().projectId;
  if (!projectId) {
    throw new Error('Firebase project ID is not configured on the server.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    throw new Error('Authentication token has expired. Please sign in again.');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new Error('Authentication token issue time is invalid.');
  }
  if (payload.aud !== projectId) {
    throw new Error('Authentication token audience mismatch.');
  }
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new Error('Authentication token issuer mismatch.');
  }
  if (!payload.sub || typeof payload.sub !== 'string' || payload.sub.length > 128) {
    throw new Error('Authentication token missing subject.');
  }

  const certs = options?.certsOverride ?? (await getFirebasePublicCerts());
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error('Authentication token key ID is not recognized.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const signature = base64UrlDecode(sigB64);
  const validSig = verifier.verify(certPem, signature);
  if (!validSig) {
    throw new Error('Authentication token signature verification failed.');
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : '',
    emailVerified: payload.email_verified === true,
    name: typeof payload.name === 'string' ? payload.name : undefined,
    token: idToken,
  };
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in with Google.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Missing Bearer authentication token.' });
    return;
  }
  try {
    const user = await verifyFirebaseIdToken(token);
    req.user = user;
    next();
  } catch (err) {
    res.status(401).json({
      error: err instanceof Error ? err.message : 'Invalid or expired authentication token.',
    });
  }
}

export async function optionalAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) {
      try {
        req.user = await verifyFirebaseIdToken(token);
      } catch {
        // Leave req.user undefined on invalid optional token
      }
    }
  }
  next();
}

export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (!isAuthorizedAdminEmail(req.user.email, req.user.emailVerified)) {
    res.status(403).json({
      error: 'Administrator access denied. This account is not an authorized AgriSmart administrator.',
    });
    return;
  }
  next();
}

// --- Sliding-Window Rate Limiter ---
interface RateBucket {
  timestamps: number[];
}

export function createRateLimiter(options: { windowMs: number; maxRequests: number; label: string }) {
  const buckets = new Map<string, RateBucket>();

  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const key = req.user?.uid || req.ip || 'unknown';
    const now = Date.now();
    const cutoff = now - options.windowMs;

    const bucket = buckets.get(key) || { timestamps: [] };
    bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);

    if (bucket.timestamps.length >= options.maxRequests) {
      res.status(429).json({
        error: `Too many ${options.label} requests. Please wait a moment and try again.`,
      });
      return;
    }

    bucket.timestamps.push(now);
    buckets.set(key, bucket);

    // Opportunistic cleanup to keep memory bounded
    if (buckets.size > 2000) {
      for (const [k, b] of buckets.entries()) {
        if (b.timestamps.length === 0 || b.timestamps[b.timestamps.length - 1] < cutoff) {
          buckets.delete(k);
        }
      }
    }

    next();
  };
}

// --- Telemetry, Usage & Error Monitoring ---
const serverStartTime = Date.now();
let totalApiRequests = 0;
const moduleUsageCounters = {
  crop: 0,
  disease: 0,
  yield: 0,
  chat: 0,
  decision: 0,
  weather: 0,
};

const recentErrors: ServerErrorLogEntry[] = [];
const MAX_ERROR_LOG = 50;

export function incrementApiRequests() {
  totalApiRequests += 1;
}

export function recordModuleUsage(module: keyof typeof moduleUsageCounters) {
  moduleUsageCounters[module] += 1;
}

export function recordServerError(route: string, status: number, message: string) {
  const safeMsg = message.replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]').slice(0, 240);
  recentErrors.unshift({
    id: `err_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    route: route.slice(0, 120),
    status,
    message: safeMsg,
  });
  if (recentErrors.length > MAX_ERROR_LOG) {
    recentErrors.length = MAX_ERROR_LOG;
  }
}

export function getTelemetrySnapshot() {
  return {
    uptimeSeconds: Math.round((Date.now() - serverStartTime) / 1000),
    requestsTotal: totalApiRequests,
    moduleUsage: { ...moduleUsageCounters },
    recentErrors: [...recentErrors],
  };
}
