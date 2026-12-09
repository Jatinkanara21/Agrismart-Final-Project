import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile as updateFirebaseAuthProfile,
} from 'firebase/auth';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  firebaseAvailable,
  googleProvider,
} from '../lib/firebase';
import { firestoreRepo, type DataRepository } from '../lib/repository';
import { apiClient } from '../lib/apiClient';
import { normalizeUiLanguage, UI_TRANSLATIONS, type UiDictionary, type UiLanguage } from '../i18n/translations';
import type {
  AdminLogEntry,
  AdminTelemetryResponse,
  AnalysisRecord,
  AppNavTab,
  ChatMessage,
  CropCatalogEntry,
  FarmActivityRecord,
  FarmPlot,
  ModuleType,
  RegionalAdvisory,
  SystemStatusResponse,
  UserProfile,
  WeatherRecordEntry,
  WeatherReport,
} from '../types/agrismart';

function isAuthorizedAdminProfile(profile: UserProfile | null): boolean {
  if (!profile) return false;
  return (
    profile.role === 'admin' &&
    profile.email.trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
  );
}

interface RegisterEmailInput {
  displayName: string;
  email: string;
  password: string;
  role: 'farmer' | 'expert';
  state: string;
  district: string;
}

interface AgriContextValue {
  authReady: boolean;
  firebaseAvailable: boolean;
  user: UserProfile | null;
  emailVerified: boolean;
  isAdmin: boolean;
  isExpert: boolean;
  authError: string | null;
  authNotice: string | null;
  activeTab: AppNavTab;
  setActiveTab: (tab: AppNavTab) => void;
  uiLanguage: UiLanguage;
  setUiLanguage: (lang: UiLanguage) => void;
  t: UiDictionary;
  textModelChoice: 'llama3.2' | 'qwen2.5';
  setTextModelChoice: (model: 'llama3.2' | 'qwen2.5') => void;
  farms: FarmPlot[];
  activeFarm: FarmPlot | null;
  setActiveFarmId: (farmId: string) => void;
  analyses: AnalysisRecord[];
  farmActivities: FarmActivityRecord[];
  weatherRecords: WeatherRecordEntry[];
  cropsCatalog: CropCatalogEntry[];
  chatMessages: ChatMessage[];
  advisories: RegionalAdvisory[];
  allUsers: UserProfile[];
  allFarms: FarmPlot[];
  allAnalyses: AnalysisRecord[];
  adminLogs: AdminLogEntry[];
  adminTelemetry: AdminTelemetryResponse | null;
  refreshAdminTelemetry: () => Promise<void>;
  weather: WeatherReport | null;
  weatherLoading: boolean;
  weatherError: string | null;
  systemStatus: SystemStatusResponse | null;
  dataLoading: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (input: RegisterEmailInput) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshEmailVerification: () => Promise<void>;
  clearAuthMessages: () => void;
  logout: () => Promise<void>;
  refreshData: () => Promise<void>;
  refreshWeather: (lat?: number, lon?: number, label?: string) => Promise<void>;
  updateProfile: (updates: Partial<UserProfile>) => Promise<void>;
  updateUserRoleByAdmin: (uid: string, role: 'farmer' | 'expert') => Promise<void>;
  createFarm: (farm: Omit<FarmPlot, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<FarmPlot>;
  updateFarm: (farmId: string, updates: Partial<FarmPlot>) => Promise<void>;
  deleteFarm: (farmId: string) => Promise<void>;
  saveAnalysis: (record: Omit<AnalysisRecord, 'id' | 'ownerId' | 'createdAt'>) => Promise<AnalysisRecord>;
  deleteAnalysis: (analysisId: string, moduleType: ModuleType) => Promise<void>;
  saveFarmActivity: (
    activity: Omit<FarmActivityRecord, 'id' | 'ownerId' | 'createdAt'>
  ) => Promise<FarmActivityRecord>;
  deleteFarmActivity: (activityId: string) => Promise<void>;
  saveCropCatalogItem: (
    crop: Omit<CropCatalogEntry, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  deleteCropCatalogItem: (cropId: string) => Promise<void>;
  saveChatTurn: (msg: Omit<ChatMessage, 'id' | 'ownerId' | 'createdAt'>) => Promise<ChatMessage>;
  clearChat: () => Promise<void>;
  createAdvisory: (
    advisory: Omit<RegionalAdvisory, 'id' | 'authorId' | 'authorName' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  toggleAdvisory: (advisoryId: string, active: boolean) => Promise<void>;
  deleteAdvisory: (advisoryId: string) => Promise<void>;
}

const AgriContext = createContext<AgriContextValue | null>(null);

function formatFirebaseAuthError(err: unknown, fallback: string): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err && typeof (err as { code?: unknown }).code === 'string'
      ? (err as { code: string }).code
      : '';
  const raw = err instanceof Error ? err.message : fallback;
  const combined = `${code} ${raw}`.toLowerCase();

  if (combined.includes('email-already-in-use')) {
    return 'An account with this email already exists. Use Login, Google Sign-In, or Forgot Password instead.';
  }
  if (combined.includes('missing-email')) {
    return 'Please enter your email address first (or sign in using Continue with Google).';
  }
  if (combined.includes('invalid-credential') || combined.includes('wrong-password') || combined.includes('user-not-found')) {
    return 'Incorrect email or password. Check your details, use Forgot Password, or continue with Google Sign-In.';
  }
  if (combined.includes('weak-password')) {
    return 'Password is too weak. Please enter at least 6 characters.';
  }
  if (combined.includes('invalid-email')) {
    return 'Please enter a valid email address.';
  }
  if (combined.includes('too-many-requests')) {
    return 'Too many sign-in attempts. Please wait a few minutes before retrying.';
  }
  if (combined.includes('popup-closed-by-user')) {
    return 'Sign-in window was closed. Please try signing in again.';
  }
  if (combined.includes('popup-blocked')) {
    return 'Browser blocked the Google sign-in popup. Allow popups or sign in with Email and Password.';
  }
  if (combined.includes('unauthorized-domain')) {
    return 'This website domain needs to be listed under Firebase Authentication → Authorized domains.';
  }
  if (combined.includes('operation-not-allowed')) {
    return 'Email/Password sign-in is currently disabled in Firebase Authentication Console.';
  }
  return raw.replace('Firebase: ', '') || fallback;
}

export function AgriProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [emailVerified, setEmailVerified] = useState(true);
  const pendingRegMetaRef = useRef<{
    role: 'farmer' | 'expert';
    state: string;
    district: string;
    displayName: string;
  } | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [activeTabState, setActiveTabState] = useState<AppNavTab>('overview');
  const [uiLanguage, setUiLanguageState] = useState<UiLanguage>('English');
  const [textModelChoice, setTextModelChoice] = useState<'llama3.2' | 'qwen2.5'>('llama3.2');

  const [farms, setFarms] = useState<FarmPlot[]>([]);
  const [activeFarmId, setActiveFarmId] = useState<string>('');
  const [analyses, setAnalyses] = useState<AnalysisRecord[]>([]);
  const [farmActivities, setFarmActivities] = useState<FarmActivityRecord[]>([]);
  const [weatherRecords, setWeatherRecords] = useState<WeatherRecordEntry[]>([]);
  const [cropsCatalog, setCropsCatalog] = useState<CropCatalogEntry[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [advisories, setAdvisories] = useState<RegionalAdvisory[]>([]);

  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [allFarms, setAllFarms] = useState<FarmPlot[]>([]);
  const [allAnalyses, setAllAnalyses] = useState<AnalysisRecord[]>([]);
  const [adminLogs, setAdminLogs] = useState<AdminLogEntry[]>([]);
  const [adminTelemetry, setAdminTelemetry] = useState<AdminTelemetryResponse | null>(null);

  const [weather, setWeather] = useState<WeatherReport | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [systemStatus, setSystemStatus] = useState<SystemStatusResponse | null>(null);
  const [dataLoading, setDataLoading] = useState(false);

  const repo: DataRepository = firestoreRepo;
  const isAdmin = useMemo(() => isAuthorizedAdminProfile(user), [user]);
  const isExpert = useMemo(() => user?.role === 'expert', [user]);
  const t = useMemo(() => UI_TRANSLATIONS[uiLanguage], [uiLanguage]);

  const setActiveTab = useCallback(
    (tab: AppNavTab) => {
      if (tab.startsWith('admin-') && !isAuthorizedAdminProfile(user)) {
        setActiveTabState('overview');
        return;
      }
      if (tab.startsWith('expert-') && user?.role !== 'expert' && !isAuthorizedAdminProfile(user)) {
        setActiveTabState('overview');
        return;
      }
      setActiveTabState(tab);
      try {
        window.location.hash = `#/${tab}`;
      } catch {
        // Ignore hash write errors in restricted contexts
      }
    },
    [user]
  );

  const activeFarm = useMemo(() => {
    if (!farms.length) return null;
    return farms.find((f) => f.id === activeFarmId) || farms[0];
  }, [farms, activeFarmId]);

  const loadSystemStatus = useCallback(async () => {
    try {
      const status = await apiClient.getStatus();
      setSystemStatus(status);
    } catch {
      // Ignore transient status fetch failure
    }
  }, []);

  const loadCropsCatalog = useCallback(async () => {
    try {
      const [dbCrops, apiCropsRes] = await Promise.all([
        repo.listCrops().catch(() => []),
        apiClient.getCrops().catch(() => ({ crops: [] })),
      ]);
      const combined = [...dbCrops];
      for (const c of apiCropsRes.crops) {
        if (!combined.some((existing) => existing.cropName.toLowerCase() === c.cropName.toLowerCase())) {
          combined.push(c);
        }
      }
      setCropsCatalog(combined);
    } catch {
      // Ignore transient error
    }
  }, [repo]);

  const refreshAdminTelemetry = useCallback(async () => {
    if (!isAuthorizedAdminProfile(user)) return;
    try {
      const [telemetry, logs] = await Promise.all([
        apiClient.getAdminHealth(),
        repo.listAdminLogs().catch(() => []),
      ]);
      setAdminTelemetry(telemetry);
      setAdminLogs(logs);
    } catch {
      // Admin telemetry error handled gracefully
    }
  }, [user, repo]);

  const refreshWeather = useCallback(
    async (lat?: number, lon?: number, label?: string) => {
      const targetLat = lat ?? activeFarm?.latitude ?? 22.5645;
      const targetLon = lon ?? activeFarm?.longitude ?? 72.9289;
      const targetLabel =
        label ?? (activeFarm ? `${activeFarm.district}, ${activeFarm.state}` : 'Anand, Gujarat');

      setWeatherLoading(true);
      setWeatherError(null);
      try {
        const report = await apiClient.getWeather(targetLat, targetLon, targetLabel);
        setWeather(report);
        if (user) {
          void repo
            .saveWeatherRecord({
              ownerId: user.uid,
              locationLabel: report.locationLabel,
              latitude: report.latitude,
              longitude: report.longitude,
              temperatureC: report.current.temperatureC,
              humidityPct: report.current.humidityPct,
              precipitationMm: report.current.precipitationMm,
              windSpeedKmh: report.current.windSpeedKmh,
              condition: report.current.condition,
              source: report.source,
              fetchedAt: report.fetchedAt,
            })
            .then((saved) => setWeatherRecords((prev) => [saved, ...prev.slice(0, 14)]))
            .catch(() => {});
        }
      } catch (err) {
        setWeatherError(err instanceof Error ? err.message : 'Unable to fetch live weather forecast.');
      } finally {
        setWeatherLoading(false);
      }
    },
    [activeFarm, user, repo]
  );

  const hydrateWorkspace = useCallback(
    async (profile: UserProfile, targetRepo: DataRepository) => {
      setDataLoading(true);
      try {
        const authorizedAdmin = isAuthorizedAdminProfile(profile);
        const canManageAdvisories = authorizedAdmin || profile.role === 'expert';
        const [
          userFarms,
          userAnalyses,
          userActivities,
          userWeatherRecs,
          userChats,
          activeAdvisories,
        ] = await Promise.all([
          targetRepo.listFarms(profile.uid, false),
          targetRepo.listAnalyses(profile.uid, false),
          targetRepo.listFarmActivities(profile.uid).catch(() => []),
          targetRepo.listWeatherRecords(profile.uid).catch(() => []),
          targetRepo.listChatMessages(profile.uid).catch(() => []),
          targetRepo.listAdvisories(canManageAdvisories).catch(() => []),
        ]);

        let resolvedFarms = userFarms;
        if (resolvedFarms.length === 0 && !authorizedAdmin) {
          const starter = await targetRepo.createFarm(profile.uid, {
            name: 'Home Farm Plot',
            district: profile.district || 'Anand',
            state: profile.state || 'Gujarat',
            latitude: 22.5645,
            longitude: 72.9289,
            areaAcres: 3.0,
            soilType: 'Alluvial',
            irrigationType: 'Canal',
            season: 'Kharif',
            currentCrop: 'Basmati Paddy (Rice)',
            nitrogen: 78,
            phosphorus: 40,
            potassium: 52,
            soilPh: 7.0,
          });
          resolvedFarms = [starter];
        }

        setFarms(resolvedFarms);
        setActiveFarmId((prev) =>
          resolvedFarms.some((f) => f.id === prev) ? prev : resolvedFarms[0]?.id || ''
        );
        setAnalyses(userAnalyses);
        setFarmActivities(userActivities);
        setWeatherRecords(userWeatherRecs);
        setChatMessages(userChats);
        setAdvisories(activeAdvisories);
        setUiLanguageState(normalizeUiLanguage(profile.preferredLanguage));
        setDataLoading(false);
        void loadCropsCatalog();

        if (authorizedAdmin) {
          void Promise.all([
            targetRepo.listAllUsers().catch(() => [profile]),
            targetRepo.listFarms(profile.uid, true).catch(() => resolvedFarms),
            targetRepo.listAnalyses(profile.uid, true).catch(() => userAnalyses),
            apiClient.getAdminHealth().catch(() => null),
            targetRepo.listAdminLogs().catch(() => []),
          ]).then(([usersList, farmsList, analysesList, telemetry, logs]) => {
            setAllUsers(usersList);
            setAllFarms(farmsList);
            setAllAnalyses(analysesList);
            setAdminTelemetry(telemetry);
            setAdminLogs(logs);
          });
        } else {
          setAllUsers([]);
          setAllFarms([]);
          setAllAnalyses([]);
          setAdminTelemetry(null);
          setAdminLogs([]);
        }
      } finally {
        setDataLoading(false);
      }
    },
    [loadCropsCatalog]
  );

  useEffect(() => {
    void loadSystemStatus();
  }, [loadSystemStatus]);

  useEffect(() => {
    let active = true;

    if (!firebaseAvailable || !auth) {
      setAuthReady(true);
      return () => {
        active = false;
      };
    }

    void getRedirectResult(auth).catch((err) => {
      if (active) {
        setAuthError(formatFirebaseAuthError(err, 'Google Sign-In redirect could not complete.'));
      }
    });

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!active) return;
      if (fbUser) {
        setEmailVerified(fbUser.emailVerified);
        const regMeta = pendingRegMetaRef.current;
        try {
          setAuthError(null);
          const profile = await firestoreRepo.getOrCreateUserProfile(fbUser.uid, {
            displayName: fbUser.displayName || regMeta?.displayName || 'Farmer',
            email: fbUser.email || '',
            role: regMeta?.role,
            state: regMeta?.state,
            district: regMeta?.district,
          });
          pendingRegMetaRef.current = null;
          if (!active) return;
          setUser(profile);
          const defaultTab: AppNavTab = isAuthorizedAdminProfile(profile)
            ? 'admin-overview'
            : profile.role === 'expert'
              ? 'expert-crops'
              : 'overview';
          setActiveTabState(defaultTab);
          setAuthReady(true);
          void hydrateWorkspace(profile, firestoreRepo);
        } catch (err) {
          setAuthError(
            err instanceof Error
              ? err.message
              : 'Could not load your Firebase profile. Please try signing in again.'
          );
        } finally {
          if (active) setAuthReady(true);
        }
      } else {
        setUser(null);
        setEmailVerified(true);
        setFarms([]);
        setAnalyses([]);
        setFarmActivities([]);
        setWeatherRecords([]);
        setChatMessages([]);
        setAdvisories([]);
        setAllUsers([]);
        setAllFarms([]);
        setAllAnalyses([]);
        setAdminLogs([]);
        setAdminTelemetry(null);
        setActiveTabState('overview');
        setAuthReady(true);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [hydrateWorkspace]);

  useEffect(() => {
    if (user && activeFarm) {
      void refreshWeather(
        activeFarm.latitude,
        activeFarm.longitude,
        `${activeFarm.district}, ${activeFarm.state}`
      );
    } else if (user && !activeFarm && !weather) {
      void refreshWeather(22.5645, 72.9289, `${user.district || 'Anand'}, ${user.state || 'Gujarat'}`);
    }
  }, [user?.uid, activeFarm?.id]);

  const setUiLanguage = useCallback(
    (lang: UiLanguage) => {
      setUiLanguageState(lang);
      if (user) {
        void repo
          .updateUserProfile(user.uid, { preferredLanguage: lang })
          .then((updated) => setUser(updated))
          .catch(() => {});
      }
    },
    [user, repo]
  );

  const clearAuthMessages = useCallback(() => {
    setAuthError(null);
    setAuthNotice(null);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (!auth) {
      setAuthError('Firebase Auth is not configured in this environment.');
      return;
    }
    setAuthError(null);
    setAuthNotice(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err && typeof (err as { code?: unknown }).code === 'string'
          ? (err as { code: string }).code
          : '';
      if (code === 'auth/popup-blocked') {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirErr) {
          setAuthError(formatFirebaseAuthError(redirErr, 'Google Sign-In failed.'));
          return;
        }
      }
      setAuthError(formatFirebaseAuthError(err, 'Google Sign-In failed.'));
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    if (!auth) {
      setAuthError('Firebase Auth is not configured in this environment.');
      return;
    }
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setAuthError('Please enter your email address before signing in.');
      return;
    }
    setAuthError(null);
    setAuthNotice(null);
    try {
      await signInWithEmailAndPassword(auth, cleanEmail, password);
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err, 'Email sign-in failed.'));
    }
  }, []);

  const registerWithEmail = useCallback(async (input: RegisterEmailInput) => {
    if (!auth) {
      setAuthError('Firebase Auth is not configured in this environment.');
      return;
    }
    const cleanEmail = input.email.trim();
    if (!cleanEmail) {
      setAuthError('Please enter your email address before creating an account.');
      return;
    }
    setAuthError(null);
    setAuthNotice(null);
    try {
      pendingRegMetaRef.current = {
        role: input.role,
        state: input.state,
        district: input.district,
        displayName: input.displayName.trim(),
      };
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, input.password);
      await updateFirebaseAuthProfile(cred.user, { displayName: input.displayName.trim() }).catch(() => {});
      await sendEmailVerification(cred.user).catch(() => {});
      setAuthNotice(
        `Welcome! Verification email sent to ${cleanEmail}.`
      );
    } catch (err) {
      pendingRegMetaRef.current = null;
      setAuthError(formatFirebaseAuthError(err, 'Registration failed.'));
    }
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    if (!auth) {
      setAuthError('Firebase Auth is not configured in this environment.');
      return;
    }
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setAuthError('Please enter your email address before requesting a password reset link.');
      return;
    }
    setAuthError(null);
    setAuthNotice(null);
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setAuthNotice(`Password reset link sent to ${cleanEmail}. Check your inbox and spam folder.`);
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err, 'Could not send password reset email.'));
    }
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth?.currentUser) return;
    setAuthError(null);
    try {
      await sendEmailVerification(auth.currentUser);
      setAuthNotice(`Verification email resent to ${auth.currentUser.email}.`);
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err, 'Unable to resend verification email.'));
    }
  }, []);

  const refreshEmailVerification = useCallback(async () => {
    if (!auth?.currentUser) return;
    await auth.currentUser.reload();
    setEmailVerified(auth.currentUser.emailVerified);
    if (auth.currentUser.emailVerified) {
      const regMeta = pendingRegMetaRef.current;
      const profile = await firestoreRepo.getOrCreateUserProfile(auth.currentUser.uid, {
        displayName: auth.currentUser.displayName || regMeta?.displayName || 'Farmer',
        email: auth.currentUser.email || '',
        role: regMeta?.role,
        state: regMeta?.state,
        district: regMeta?.district,
      });
      setUser(profile);
      await hydrateWorkspace(profile, firestoreRepo);
    }
  }, [hydrateWorkspace]);

  const logout = useCallback(async () => {
    if (auth?.currentUser) {
      await signOut(auth).catch(() => {});
    }
    setUser(null);
    setAuthError(null);
    setAuthNotice(null);
    setEmailVerified(true);
    setFarms([]);
    setAnalyses([]);
    setFarmActivities([]);
    setWeatherRecords([]);
    setChatMessages([]);
    setAdvisories([]);
    setAllUsers([]);
    setAllFarms([]);
    setAllAnalyses([]);
    setAdminLogs([]);
    setAdminTelemetry(null);
    setActiveTabState('overview');
  }, []);

  const refreshData = useCallback(async () => {
    if (!user) return;
    await hydrateWorkspace(user, repo);
  }, [user, repo, hydrateWorkspace]);

  const updateProfile = useCallback(
    async (updates: Partial<UserProfile>) => {
      if (!user) return;
      const updated = await repo.updateUserProfile(user.uid, updates);
      setUser(updated);
      if (updates.preferredLanguage) {
        setUiLanguageState(normalizeUiLanguage(updates.preferredLanguage));
      }
    },
    [user, repo]
  );

  const updateUserRoleByAdmin = useCallback(
    async (uid: string, role: 'farmer' | 'expert') => {
      if (!isAuthorizedAdminProfile(user) || !user) {
        throw new Error('Administrator access required.');
      }
      await repo.updateUserRoleByAdmin(uid, role);
      setAllUsers((prev) => prev.map((u) => (u.uid === uid ? { ...u, role } : u)));
      const log = await repo.saveAdminLog({
        actorId: user.uid,
        actorEmail: user.email,
        action: 'UPDATE_USER_ROLE',
        target: uid,
        details: `Changed user role to ${role}`,
      });
      setAdminLogs((prev) => [log, ...prev]);
    },
    [user, repo]
  );

  const createFarm = useCallback(
    async (farm: Omit<FarmPlot, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
      if (!user) throw new Error('Sign in required.');
      const created = await repo.createFarm(user.uid, farm);
      setFarms((prev) => [created, ...prev]);
      setActiveFarmId(created.id);
      if (isAuthorizedAdminProfile(user)) {
        setAllFarms((prev) => [created, ...prev]);
      }
      return created;
    },
    [user, repo]
  );

  const updateFarm = useCallback(
    async (farmId: string, updates: Partial<FarmPlot>) => {
      await repo.updateFarm(farmId, updates);
      setFarms((prev) =>
        prev.map((f) => (f.id === farmId ? { ...f, ...updates, updatedAt: new Date().toISOString() } : f))
      );
    },
    [repo]
  );

  const deleteFarm = useCallback(
    async (farmId: string) => {
      await repo.deleteFarm(farmId);
      setFarms((prev) => {
        const next = prev.filter((f) => f.id !== farmId);
        if (activeFarmId === farmId) {
          setActiveFarmId(next[0]?.id || '');
        }
        return next;
      });
    },
    [repo, activeFarmId]
  );

  const saveAnalysis = useCallback(
    async (record: Omit<AnalysisRecord, 'id' | 'ownerId' | 'createdAt'>) => {
      if (!user) throw new Error('Sign in required.');
      const created = await repo.saveAnalysis({ ...record, ownerId: user.uid });
      setAnalyses((prev) => [created, ...prev]);
      if (isAuthorizedAdminProfile(user)) {
        setAllAnalyses((prev) => [created, ...prev]);
      }
      return created;
    },
    [user, repo]
  );

  const deleteAnalysis = useCallback(
    async (analysisId: string, moduleType: ModuleType) => {
      await repo.deleteAnalysis(analysisId, moduleType);
      setAnalyses((prev) => prev.filter((a) => a.id !== analysisId));
      setAllAnalyses((prev) => prev.filter((a) => a.id !== analysisId));
    },
    [repo]
  );

  const saveFarmActivity = useCallback(
    async (activity: Omit<FarmActivityRecord, 'id' | 'ownerId' | 'createdAt'>) => {
      if (!user) throw new Error('Sign in required.');
      const created = await repo.saveFarmActivity({ ...activity, ownerId: user.uid });
      setFarmActivities((prev) => [created, ...prev]);
      return created;
    },
    [user, repo]
  );

  const deleteFarmActivity = useCallback(
    async (activityId: string) => {
      await repo.deleteFarmActivity(activityId);
      setFarmActivities((prev) => prev.filter((a) => a.id !== activityId));
    },
    [repo]
  );

  const saveCropCatalogItem = useCallback(
    async (crop: Omit<CropCatalogEntry, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>) => {
      if (!user || (!isAuthorizedAdminProfile(user) && user.role !== 'expert')) {
        throw new Error('Expert or Administrator access required.');
      }
      const saved = await repo.saveCrop({ ...crop, createdBy: user.uid });
      setCropsCatalog((prev) => [saved, ...prev]);
      if (isAuthorizedAdminProfile(user)) {
        const log = await repo.saveAdminLog({
          actorId: user.uid,
          actorEmail: user.email,
          action: 'ADD_CROP_CATALOG',
          target: saved.cropName,
          details: `${saved.season} crop added to catalog`,
        });
        setAdminLogs((prev) => [log, ...prev]);
      }
    },
    [user, repo]
  );

  const deleteCropCatalogItem = useCallback(
    async (cropId: string) => {
      if (!user || (!isAuthorizedAdminProfile(user) && user.role !== 'expert')) {
        throw new Error('Expert or Administrator access required.');
      }
      await repo.deleteCrop(cropId);
      setCropsCatalog((prev) => prev.filter((c) => c.id !== cropId));
    },
    [user, repo]
  );

  const saveChatTurn = useCallback(
    async (msg: Omit<ChatMessage, 'id' | 'ownerId' | 'createdAt'>) => {
      if (!user) throw new Error('Sign in required.');
      const created = await repo.saveChatMessage({ ...msg, ownerId: user.uid });
      setChatMessages((prev) => [...prev, created]);
      return created;
    },
    [user, repo]
  );

  const clearChat = useCallback(async () => {
    if (!user) return;
    await repo.clearChatMessages(user.uid);
    setChatMessages([]);
  }, [user, repo]);

  const createAdvisory = useCallback(
    async (
      advisory: Omit<RegionalAdvisory, 'id' | 'authorId' | 'authorName' | 'createdAt' | 'updatedAt'>
    ) => {
      if (!user || (!isAuthorizedAdminProfile(user) && user.role !== 'expert')) {
        throw new Error('Expert or Administrator access required.');
      }
      const created = await repo.createAdvisory({
        ...advisory,
        authorId: user.uid,
        authorName: user.displayName,
      });
      setAdvisories((prev) => [created, ...prev]);
      if (isAuthorizedAdminProfile(user)) {
        const log = await repo.saveAdminLog({
          actorId: user.uid,
          actorEmail: user.email,
          action: 'PUBLISH_NOTIFICATION',
          target: created.title,
          details: `Region: ${created.region} (${created.severity})`,
        });
        setAdminLogs((prev) => [log, ...prev]);
      }
    },
    [user, repo]
  );

  const toggleAdvisory = useCallback(
    async (advisoryId: string, active: boolean) => {
      if (!user || (!isAuthorizedAdminProfile(user) && user.role !== 'expert')) {
        throw new Error('Expert or Administrator access required.');
      }
      await repo.toggleAdvisoryActive(advisoryId, active);
      setAdvisories((prev) => prev.map((a) => (a.id === advisoryId ? { ...a, active } : a)));
    },
    [user, repo]
  );

  const deleteAdvisory = useCallback(
    async (advisoryId: string) => {
      if (!user || (!isAuthorizedAdminProfile(user) && user.role !== 'expert')) {
        throw new Error('Expert or Administrator access required.');
      }
      await repo.deleteAdvisory(advisoryId);
      setAdvisories((prev) => prev.filter((a) => a.id !== advisoryId));
    },
    [user, repo]
  );

  const value: AgriContextValue = {
    authReady,
    firebaseAvailable,
    user,
    emailVerified,
    isAdmin,
    isExpert,
    authError,
    authNotice,
    activeTab: activeTabState,
    setActiveTab,
    uiLanguage,
    setUiLanguage,
    t,
    textModelChoice,
    setTextModelChoice,
    farms,
    activeFarm,
    setActiveFarmId,
    analyses,
    farmActivities,
    weatherRecords,
    cropsCatalog,
    chatMessages,
    advisories,
    allUsers,
    allFarms,
    allAnalyses,
    adminLogs,
    adminTelemetry,
    refreshAdminTelemetry,
    weather,
    weatherLoading,
    weatherError,
    systemStatus,
    dataLoading,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    sendPasswordReset,
    resendVerificationEmail,
    refreshEmailVerification,
    clearAuthMessages,
    logout,
    refreshData,
    refreshWeather,
    updateProfile,
    updateUserRoleByAdmin,
    createFarm,
    updateFarm,
    deleteFarm,
    saveAnalysis,
    deleteAnalysis,
    saveFarmActivity,
    deleteFarmActivity,
    saveCropCatalogItem,
    deleteCropCatalogItem,
    saveChatTurn,
    clearChat,
    createAdvisory,
    toggleAdvisory,
    deleteAdvisory,
  };

  return <AgriContext.Provider value={value}>{children}</AgriContext.Provider>;
}

export function useAgri() {
  const ctx = useContext(AgriContext);
  if (!ctx) throw new Error('useAgri must be used within AgriProvider');
  return ctx;
}
