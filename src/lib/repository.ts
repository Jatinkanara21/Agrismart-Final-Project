import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import type {
  AdminLogEntry,
  AnalysisRecord,
  ChatMessage,
  CropCatalogEntry,
  FarmActivityRecord,
  FarmPlot,
  ModuleType,
  RegionalAdvisory,
  UserProfile,
  UserRole,
  WeatherRecordEntry,
} from '../types/agrismart';
import { clampNumber, generateSafeId, sanitizeString } from '../utils/agronomy';

function timestampToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function getCollectionForModule(moduleType: ModuleType): string {
  switch (moduleType) {
    case 'crop':
      return 'crop_recommendations';
    case 'disease':
      return 'disease_detections';
    case 'yield':
      return 'yield_predictions';
    case 'decision':
    default:
      return 'analyses';
  }
}

export interface DataRepository {
  getOrCreateUserProfile(
    uid: string,
    defaults: { displayName: string; email: string; role?: 'farmer' | 'expert'; state?: string; district?: string }
  ): Promise<UserProfile>;
  updateUserProfile(uid: string, updates: Partial<UserProfile>): Promise<UserProfile>;
  updateUserRoleByAdmin(uid: string, role: 'farmer' | 'expert'): Promise<void>;
  listAllUsers(): Promise<UserProfile[]>;
  listFarms(ownerId: string, isAdmin?: boolean): Promise<FarmPlot[]>;
  createFarm(
    ownerId: string,
    farm: Omit<FarmPlot, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ): Promise<FarmPlot>;
  updateFarm(farmId: string, updates: Partial<FarmPlot>): Promise<void>;
  deleteFarm(farmId: string): Promise<void>;
  listAnalyses(ownerId: string, isAdmin?: boolean): Promise<AnalysisRecord[]>;
  saveAnalysis(record: Omit<AnalysisRecord, 'id' | 'createdAt'>): Promise<AnalysisRecord>;
  deleteAnalysis(analysisId: string, moduleType: ModuleType): Promise<void>;
  listWeatherRecords(ownerId: string): Promise<WeatherRecordEntry[]>;
  saveWeatherRecord(record: Omit<WeatherRecordEntry, 'id' | 'createdAt'>): Promise<WeatherRecordEntry>;
  listCrops(): Promise<CropCatalogEntry[]>;
  saveCrop(crop: Omit<CropCatalogEntry, 'id' | 'createdAt' | 'updatedAt'>): Promise<CropCatalogEntry>;
  deleteCrop(cropId: string): Promise<void>;
  listChatMessages(ownerId: string): Promise<ChatMessage[]>;
  saveChatMessage(msg: Omit<ChatMessage, 'id' | 'createdAt'>): Promise<ChatMessage>;
  clearChatMessages(ownerId: string): Promise<void>;
  listAdvisories(includeInactive?: boolean): Promise<RegionalAdvisory[]>;
  createAdvisory(
    advisory: Omit<RegionalAdvisory, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<RegionalAdvisory>;
  toggleAdvisoryActive(advisoryId: string, active: boolean): Promise<void>;
  deleteAdvisory(advisoryId: string): Promise<void>;
  listFarmActivities(ownerId: string): Promise<FarmActivityRecord[]>;
  saveFarmActivity(
    activity: Omit<FarmActivityRecord, 'id' | 'createdAt'>
  ): Promise<FarmActivityRecord>;
  deleteFarmActivity(activityId: string): Promise<void>;
  listAdminLogs(): Promise<AdminLogEntry[]>;
  saveAdminLog(entry: Omit<AdminLogEntry, 'id' | 'createdAt'>): Promise<AdminLogEntry>;
}

export class FirestoreRepository implements DataRepository {
  private requireDb() {
    if (!db) throw new Error('Firestore is not initialized.');
    return db;
  }

  async getOrCreateUserProfile(
    uid: string,
    defaults: { displayName: string; email: string; role?: 'farmer' | 'expert'; state?: string; district?: string }
  ): Promise<UserProfile> {
    const firestore = this.requireDb();
    const path = `users/${uid}`;
    try {
      const ref = doc(firestore, 'users', uid);
      const snap = await getDoc(ref);
      const isBootstrappedAdmin =
        defaults.email.trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

      if (snap.exists()) {
        const data = snap.data();
        const storedRole: UserRole =
          data.role === 'expert' ? 'expert' : data.role === 'admin' ? 'admin' : 'farmer';
        const resolvedRole: UserRole = isBootstrappedAdmin
          ? 'admin'
          : storedRole === 'expert'
            ? 'expert'
            : 'farmer';
        return {
          uid: data.uid,
          displayName: data.displayName,
          email: data.email,
          role: resolvedRole,
          phone: data.phone || '',
          state: data.state,
          district: data.district,
          village: data.village || '',
          preferredLanguage: data.preferredLanguage || 'English',
          farmingExperienceYears: Number(data.farmingExperienceYears ?? 0),
          createdAt: timestampToIso(data.createdAt),
          updatedAt: timestampToIso(data.updatedAt),
        };
      }

      const role: UserRole = isBootstrappedAdmin
        ? 'admin'
        : defaults.role === 'expert'
          ? 'expert'
          : 'farmer';
      const payload = {
        uid,
        displayName: sanitizeString(defaults.displayName, 100) || 'Farmer',
        email: sanitizeString(defaults.email, 200),
        role,
        phone: '',
        state: sanitizeString(defaults.state || 'Gujarat', 80) || 'Gujarat',
        district: sanitizeString(defaults.district || 'Anand', 80) || 'Anand',
        village: '',
        preferredLanguage: 'English' as const,
        farmingExperienceYears: 5,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, payload);

      const now = new Date().toISOString();
      return {
        ...payload,
        role,
        preferredLanguage: 'English',
        createdAt: now,
        updatedAt: now,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  async updateUserProfile(uid: string, updates: Partial<UserProfile>): Promise<UserProfile> {
    const firestore = this.requireDb();
    const path = `users/${uid}`;
    try {
      const ref = doc(firestore, 'users', uid);
      const safePatch = {
        displayName: sanitizeString(updates.displayName ?? 'Farmer', 100),
        phone: sanitizeString(updates.phone ?? '', 30),
        state: sanitizeString(updates.state ?? 'Gujarat', 80),
        district: sanitizeString(updates.district ?? 'Anand', 80),
        village: sanitizeString(updates.village ?? '', 80),
        preferredLanguage: updates.preferredLanguage ?? 'English',
        farmingExperienceYears: clampNumber(Number(updates.farmingExperienceYears ?? 0), 0, 80),
        updatedAt: serverTimestamp(),
      };
      await updateDoc(ref, safePatch);
      const snap = await getDoc(ref);
      const d = snap.data() || {};
      const resolvedRole: UserRole =
        String(d.email || '').trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
          ? 'admin'
          : d.role === 'expert'
            ? 'expert'
            : 'farmer';
      return {
        uid,
        displayName: d.displayName || safePatch.displayName,
        email: d.email || '',
        role: resolvedRole,
        phone: d.phone || '',
        state: d.state || safePatch.state,
        district: d.district || safePatch.district,
        village: d.village || '',
        preferredLanguage: d.preferredLanguage || 'English',
        farmingExperienceYears: Number(d.farmingExperienceYears ?? 0),
        createdAt: timestampToIso(d.createdAt),
        updatedAt: timestampToIso(d.updatedAt),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  async updateUserRoleByAdmin(uid: string, role: 'farmer' | 'expert'): Promise<void> {
    const firestore = this.requireDb();
    const path = `users/${uid}`;
    try {
      await updateDoc(doc(firestore, 'users', uid), {
        role,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  async listAllUsers(): Promise<UserProfile[]> {
    const firestore = this.requireDb();
    const path = 'users';
    try {
      const snap = await getDocs(collection(firestore, path));
      return snap.docs.map((docSnap) => {
        const d = docSnap.data();
        const role: UserRole =
          d.role === 'admin' ? 'admin' : d.role === 'expert' ? 'expert' : 'farmer';
        return {
          uid: d.uid,
          displayName: d.displayName,
          email: d.email,
          role,
          phone: d.phone || '',
          state: d.state,
          district: d.district,
          village: d.village || '',
          preferredLanguage: d.preferredLanguage || 'English',
          farmingExperienceYears: Number(d.farmingExperienceYears ?? 0),
          createdAt: timestampToIso(d.createdAt),
          updatedAt: timestampToIso(d.updatedAt),
        };
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  async listFarms(ownerId: string, isAdmin = false): Promise<FarmPlot[]> {
    const firestore = this.requireDb();
    const path = 'farms';
    try {
      const q = isAdmin
        ? query(collection(firestore, path))
        : query(collection(firestore, path), where('ownerId', '==', ownerId));
      const snap = await getDocs(q);
      return snap.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            id: d.id,
            ownerId: d.ownerId,
            name: d.name,
            district: d.district,
            state: d.state,
            latitude: Number(d.latitude),
            longitude: Number(d.longitude),
            areaAcres: Number(d.areaAcres),
            soilType: d.soilType,
            irrigationType: d.irrigationType,
            season: d.season,
            currentCrop: d.currentCrop || '',
            sowingDate: d.sowingDate || '',
            expectedHarvestDate: d.expectedHarvestDate || '',
            soilTestDate: d.soilTestDate || '',
            soilTestLab: d.soilTestLab || '',
            lastIrrigationDate: d.lastIrrigationDate || '',
            lastFertilizerNote: d.lastFertilizerNote || '',
            previousHarvests: Array.isArray(d.previousHarvests) ? d.previousHarvests : [],
            nitrogen: Number(d.nitrogen),
            phosphorus: Number(d.phosphorus),
            potassium: Number(d.potassium),
            soilPh: Number(d.soilPh),
            createdAt: timestampToIso(d.createdAt),
            updatedAt: timestampToIso(d.updatedAt),
          } as FarmPlot;
        })
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  async createFarm(
    ownerId: string,
    farm: Omit<FarmPlot, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ): Promise<FarmPlot> {
    const firestore = this.requireDb();
    const id = generateSafeId('farm');
    const path = `farms/${id}`;
    try {
      const payload = {
        id,
        ownerId,
        name: sanitizeString(farm.name, 100),
        district: sanitizeString(farm.district, 80),
        state: sanitizeString(farm.state, 80),
        latitude: clampNumber(Number(farm.latitude), -90, 90),
        longitude: clampNumber(Number(farm.longitude), -180, 180),
        areaAcres: clampNumber(Number(farm.areaAcres), 0.05, 50000),
        soilType: farm.soilType,
        irrigationType: farm.irrigationType,
        season: farm.season,
        currentCrop: sanitizeString(farm.currentCrop ?? '', 80),
        ...(farm.sowingDate ? { sowingDate: sanitizeString(farm.sowingDate, 30) } : {}),
        ...(farm.expectedHarvestDate
          ? { expectedHarvestDate: sanitizeString(farm.expectedHarvestDate, 30) }
          : {}),
        ...(farm.soilTestDate ? { soilTestDate: sanitizeString(farm.soilTestDate, 30) } : {}),
        ...(farm.soilTestLab ? { soilTestLab: sanitizeString(farm.soilTestLab, 100) } : {}),
        ...(farm.lastIrrigationDate
          ? { lastIrrigationDate: sanitizeString(farm.lastIrrigationDate, 30) }
          : {}),
        ...(farm.lastFertilizerNote
          ? { lastFertilizerNote: sanitizeString(farm.lastFertilizerNote, 160) }
          : {}),
        ...(Array.isArray(farm.previousHarvests)
          ? { previousHarvests: farm.previousHarvests.slice(0, 20) }
          : {}),
        nitrogen: clampNumber(Number(farm.nitrogen), 0, 300),
        phosphorus: clampNumber(Number(farm.phosphorus), 0, 300),
        potassium: clampNumber(Number(farm.potassium), 0, 400),
        soilPh: clampNumber(Number(farm.soilPh), 3.0, 10.0),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(firestore, 'farms', id), payload);
      const now = new Date().toISOString();
      return { ...payload, createdAt: now, updatedAt: now };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  async updateFarm(farmId: string, updates: Partial<FarmPlot>): Promise<void> {
    const firestore = this.requireDb();
    const path = `farms/${farmId}`;
    try {
      const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (updates.name !== undefined) patch.name = sanitizeString(updates.name, 100);
      if (updates.district !== undefined) patch.district = sanitizeString(updates.district, 80);
      if (updates.state !== undefined) patch.state = sanitizeString(updates.state, 80);
      if (updates.latitude !== undefined) patch.latitude = clampNumber(Number(updates.latitude), -90, 90);
      if (updates.longitude !== undefined) patch.longitude = clampNumber(Number(updates.longitude), -180, 180);
      if (updates.areaAcres !== undefined) patch.areaAcres = clampNumber(Number(updates.areaAcres), 0.05, 50000);
      if (updates.soilType !== undefined) patch.soilType = updates.soilType;
      if (updates.irrigationType !== undefined) patch.irrigationType = updates.irrigationType;
      if (updates.season !== undefined) patch.season = updates.season;
      if (updates.currentCrop !== undefined) patch.currentCrop = sanitizeString(updates.currentCrop, 80);
      if (updates.sowingDate !== undefined) patch.sowingDate = sanitizeString(updates.sowingDate, 30);
      if (updates.expectedHarvestDate !== undefined) patch.expectedHarvestDate = sanitizeString(updates.expectedHarvestDate, 30);
      if (updates.soilTestDate !== undefined) patch.soilTestDate = sanitizeString(updates.soilTestDate, 30);
      if (updates.soilTestLab !== undefined) patch.soilTestLab = sanitizeString(updates.soilTestLab, 100);
      if (updates.lastIrrigationDate !== undefined) patch.lastIrrigationDate = sanitizeString(updates.lastIrrigationDate, 30);
      if (updates.lastFertilizerNote !== undefined) patch.lastFertilizerNote = sanitizeString(updates.lastFertilizerNote, 160);
      if (updates.previousHarvests !== undefined) patch.previousHarvests = updates.previousHarvests.slice(0, 20);
      if (updates.nitrogen !== undefined) patch.nitrogen = clampNumber(Number(updates.nitrogen), 0, 300);
      if (updates.phosphorus !== undefined) patch.phosphorus = clampNumber(Number(updates.phosphorus), 0, 300);
      if (updates.potassium !== undefined) patch.potassium = clampNumber(Number(updates.potassium), 0, 400);
      if (updates.soilPh !== undefined) patch.soilPh = clampNumber(Number(updates.soilPh), 3.0, 10.0);

      await updateDoc(doc(firestore, 'farms', farmId), patch);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  async deleteFarm(farmId: string): Promise<void> {
    const firestore = this.requireDb();
    const path = `farms/${farmId}`;
    try {
      await deleteDoc(doc(firestore, 'farms', farmId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  async listAnalyses(ownerId: string, isAdmin = false): Promise<AnalysisRecord[]> {
    const firestore = this.requireDb();
    const collections = ['crop_recommendations', 'disease_detections', 'yield_predictions', 'analyses'];
    const combined: AnalysisRecord[] = [];

    for (const col of collections) {
      try {
        const q = isAdmin
          ? query(collection(firestore, col))
          : query(collection(firestore, col), where('ownerId', '==', ownerId));
        const snap = await getDocs(q);
        for (const docSnap of snap.docs) {
          const d = docSnap.data();
          combined.push({
            id: d.id,
            ownerId: d.ownerId,
            farmId: d.farmId,
            farmName: d.farmName,
            moduleType: d.moduleType,
            source: d.source,
            model: d.model,
            title: d.title,
            summary: d.summary,
            severity: d.severity,
            highlights: Array.isArray(d.highlights) ? d.highlights : [],
            createdAt: timestampToIso(d.createdAt),
          } as AnalysisRecord);
        }
      } catch {
        // Skip inaccessible legacy collection if not present
      }
    }

    return combined.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async saveAnalysis(record: Omit<AnalysisRecord, 'id' | 'createdAt'>): Promise<AnalysisRecord> {
    const firestore = this.requireDb();
    const id = generateSafeId('anl');
    const col = getCollectionForModule(record.moduleType);
    const path = `${col}/${id}`;
    try {
      const highlights = (record.highlights || [])
        .slice(0, 8)
        .map((h) => sanitizeString(h, 200))
        .filter(Boolean);
      const moduleType: AnalysisRecord['moduleType'] =
        record.moduleType === 'crop' ||
        record.moduleType === 'disease' ||
        record.moduleType === 'yield' ||
        record.moduleType === 'decision'
          ? record.moduleType
          : 'crop';
      const source: AnalysisRecord['source'] =
        record.source === 'LIVE_OLLAMA' ||
        record.source === 'RULE_BASELINE' ||
        record.source === 'UNAVAILABLE'
          ? record.source
          : 'DEMO';
      const severity: AnalysisRecord['severity'] =
        record.severity === 'high' || record.severity === 'moderate' ? record.severity : 'normal';
      const title = sanitizeString(record.title, 160);
      const summary = sanitizeString(record.summary, 1500);
      const payload = {
        id,
        ownerId: record.ownerId,
        farmId: sanitizeString(record.farmId, 128) || 'custom',
        farmName: sanitizeString(record.farmName, 100) || 'Farm Plot',
        moduleType,
        source,
        model: sanitizeString(record.model, 80) || 'agrismart-rule',
        title: title.length >= 2 ? title : 'Field Analysis',
        summary: summary.length >= 2 ? summary : 'Agronomic analysis completed.',
        severity,
        highlights,
        createdAt: serverTimestamp(),
      };
      await setDoc(doc(firestore, col, id), payload);
      return { ...payload, createdAt: new Date().toISOString() };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  async deleteAnalysis(analysisId: string, moduleType: ModuleType): Promise<void> {
    const firestore = this.requireDb();
    const col = getCollectionForModule(moduleType);
    try {
      await deleteDoc(doc(firestore, col, analysisId));
    } catch {
      // Fallback delete on legacy analyses collection
      try {
        await deleteDoc(doc(firestore, 'analyses', analysisId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `${col}/${analysisId}`);
      }
    }
  }

  async listWeatherRecords(ownerId: string): Promise<WeatherRecordEntry[]> {
    const firestore = this.requireDb();
    const path = 'weather_records';
    try {
      const q = query(collection(firestore, path), where('ownerId', '==', ownerId));
      const snap = await getDocs(q);
      return snap.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            id: d.id,
            ownerId: d.ownerId,
            locationLabel: d.locationLabel,
            latitude: Number(d.latitude),
            longitude: Number(d.longitude),
            temperatureC: Number(d.temperatureC),
            humidityPct: Number(d.humidityPct ?? 0),
            precipitationMm: Number(d.precipitationMm ?? 0),
            windSpeedKmh: Number(d.windSpeedKmh ?? 0),
            condition: d.condition || '',
            source: d.source,
            fetchedAt: d.fetchedAt || timestampToIso(d.createdAt),
            createdAt: timestampToIso(d.createdAt),
          } as WeatherRecordEntry;
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } catch {
      return [];
    }
  }

  async saveWeatherRecord(
    record: Omit<WeatherRecordEntry, 'id' | 'createdAt'>
  ): Promise<WeatherRecordEntry> {
    const firestore = this.requireDb();
    const id = generateSafeId('wth');
    const path = `weather_records/${id}`;
    try {
      const payload = {
        id,
        ownerId: record.ownerId,
        locationLabel: sanitizeString(record.locationLabel, 120),
        latitude: Number(record.latitude),
        longitude: Number(record.longitude),
        temperatureC: Number(record.temperatureC),
        humidityPct: Number(record.humidityPct),
        precipitationMm: Number(record.precipitationMm),
        windSpeedKmh: Number(record.windSpeedKmh),
        condition: sanitizeString(record.condition, 80),
        source: record.source,
        fetchedAt: sanitizeString(record.fetchedAt, 40),
        createdAt: serverTimestamp(),
      };
      await setDoc(doc(firestore, 'weather_records', id), payload);
      return { ...payload, createdAt: new Date().toISOString() };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  async listCrops(): Promise<CropCatalogEntry[]> {
    const firestore = this.requireDb();
    const path = 'crops';
    try {
      const snap = await getDocs(collection(firestore, path));
      return snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: d.id,
          cropName: d.cropName,
          localName: d.localName || '',
          season: d.season,
          preferredSoils: Array.isArray(d.preferredSoils) ? d.preferredSoils : ['Alluvial'],
          phMin: Number(d.phMin ?? 6.0),
          phMax: Number(d.phMax ?? 7.8),
          tempMinC: Number(d.tempMinC ?? 15),
          tempMaxC: Number(d.tempMaxC ?? 35),
          rainMinMm: Number(d.rainMinMm ?? 200),
          rainMaxMm: Number(d.rainMaxMm ?? 1200),
          waterNeed: d.waterNeed || 'Moderate',
          durationDays: d.durationDays || '110 days',
          avgYieldQuintalsPerAcre: Number(d.avgYieldQuintalsPerAcre ?? 12),
          sowingWindow: d.sowingWindow || '',
          fertilizerGuidance: d.fertilizerGuidance || '',
          irrigationGuidance: d.irrigationGuidance || '',
          createdBy: d.createdBy,
          createdAt: timestampToIso(d.createdAt),
          updatedAt: timestampToIso(d.updatedAt),
        } as CropCatalogEntry;
      });
    } catch {
      return [];
    }
  }

  async saveCrop(
    crop: Omit<CropCatalogEntry, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<CropCatalogEntry> {
    const firestore = this.requireDb();
    const id = generateSafeId('crop');
    const path = `crops/${id}`;
    try {
      const payload = {
        id,
        cropName: sanitizeString(crop.cropName, 100),
        localName: sanitizeString(crop.localName, 100),
        season: crop.season,
        preferredSoils: crop.preferredSoils,
        phMin: Number(crop.phMin),
        phMax: Number(crop.phMax),
        tempMinC: Number(crop.tempMinC),
        tempMaxC: Number(crop.tempMaxC),
        rainMinMm: Number(crop.rainMinMm),
        rainMaxMm: Number(crop.rainMaxMm),
        waterNeed: crop.waterNeed,
        durationDays: sanitizeString(crop.durationDays, 40),
        avgYieldQuintalsPerAcre: Number(crop.avgYieldQuintalsPerAcre),
        sowingWindow: sanitizeString(crop.sowingWindow, 80),
        fertilizerGuidance: sanitizeString(crop.fertilizerGuidance, 500),
        irrigationGuidance: sanitizeString(crop.irrigationGuidance, 500),
        createdBy: crop.createdBy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(firestore, 'crops', id), payload);
      const now = new Date().toISOString();
      return { ...payload, createdAt: now, updatedAt: now };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  async deleteCrop(cropId: string): Promise<void> {
    const firestore = this.requireDb();
    try {
      await deleteDoc(doc(firestore, 'crops', cropId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `crops/${cropId}`);
    }
  }

  async listChatMessages(ownerId: string): Promise<ChatMessage[]> {
    const firestore = this.requireDb();
    const path = 'conversations';
    try {
      const q = query(collection(firestore, path), where('ownerId', '==', ownerId));
      const snap = await getDocs(q);
      return snap.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            id: d.id,
            ownerId: d.ownerId,
            farmId: d.farmId || undefined,
            sender: d.sender,
            content: d.content,
            source: d.source,
            createdAt: timestampToIso(d.createdAt),
          } as ChatMessage;
        })
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  async saveChatMessage(msg: Omit<ChatMessage, 'id' | 'createdAt'>): Promise<ChatMessage> {
    const firestore = this.requireDb();
    const id = generateSafeId('msg');
    const path = `conversations/${id}`;
    try {
      const sender: ChatMessage['sender'] = msg.sender === 'user' ? 'user' : 'assistant';
      const source: ChatMessage['source'] =
        msg.source === 'USER' ||
        msg.source === 'LIVE_OLLAMA' ||
        msg.source === 'RULE_BASELINE' ||
        msg.source === 'DEMO'
          ? msg.source
          : sender === 'user'
            ? 'USER'
            : 'RULE_BASELINE';
      const content = sanitizeString(msg.content, 4000);
      if (!content) {
        throw new Error('Cannot save an empty chat message.');
      }
      const cleanFarmId = msg.farmId ? sanitizeString(msg.farmId, 128) : '';
      const payload = {
        id,
        ownerId: msg.ownerId,
        ...(cleanFarmId ? { farmId: cleanFarmId } : {}),
        sender,
        content,
        source,
        createdAt: serverTimestamp(),
      };
      await setDoc(doc(firestore, 'conversations', id), payload);
      return {
        id,
        ownerId: msg.ownerId,
        ...(cleanFarmId ? { farmId: cleanFarmId } : {}),
        sender,
        content,
        source,
        createdAt: new Date().toISOString(),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  async clearChatMessages(ownerId: string): Promise<void> {
    const messages = await this.listChatMessages(ownerId);
    const firestore = this.requireDb();
    for (const m of messages) {
      try {
        await deleteDoc(doc(firestore, 'conversations', m.id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `conversations/${m.id}`);
      }
    }
  }

  async listAdvisories(includeInactive = false): Promise<RegionalAdvisory[]> {
    const firestore = this.requireDb();
    const path = 'notifications';
    try {
      const q = includeInactive
        ? query(collection(firestore, path))
        : query(collection(firestore, path), where('active', '==', true));
      const snap = await getDocs(q);
      return snap.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            id: d.id,
            authorId: d.authorId,
            authorName: d.authorName,
            title: d.title,
            region: d.region,
            category: d.category,
            severity: d.severity,
            message: d.message,
            active: Boolean(d.active),
            createdAt: timestampToIso(d.createdAt),
            updatedAt: timestampToIso(d.updatedAt),
          } as RegionalAdvisory;
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  async createAdvisory(
    advisory: Omit<RegionalAdvisory, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<RegionalAdvisory> {
    const firestore = this.requireDb();
    const id = generateSafeId('ntf');
    const path = `notifications/${id}`;
    try {
      const payload = {
        id,
        authorId: advisory.authorId,
        authorName: sanitizeString(advisory.authorName, 100),
        title: sanitizeString(advisory.title, 140),
        region: sanitizeString(advisory.region, 100),
        category: advisory.category,
        severity: advisory.severity,
        message: sanitizeString(advisory.message, 1200),
        active: Boolean(advisory.active),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(firestore, 'notifications', id), payload);
      const now = new Date().toISOString();
      return { ...payload, createdAt: now, updatedAt: now };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  async toggleAdvisoryActive(advisoryId: string, active: boolean): Promise<void> {
    const firestore = this.requireDb();
    const path = `notifications/${advisoryId}`;
    try {
      await updateDoc(doc(firestore, 'notifications', advisoryId), {
        active,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  async deleteAdvisory(advisoryId: string): Promise<void> {
    const firestore = this.requireDb();
    const path = `notifications/${advisoryId}`;
    try {
      await deleteDoc(doc(firestore, 'notifications', advisoryId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  async listFarmActivities(ownerId: string): Promise<FarmActivityRecord[]> {
    const firestore = this.requireDb();
    const path = 'farming_activities';
    try {
      const q = query(collection(firestore, path), where('ownerId', '==', ownerId));
      const snap = await getDocs(q);
      return snap.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            id: d.id,
            ownerId: d.ownerId,
            farmId: d.farmId,
            farmName: d.farmName,
            activityType: d.activityType,
            date: d.date,
            cropName: d.cropName || undefined,
            summary: d.summary,
            quantityNote: d.quantityNote || undefined,
            costInr: typeof d.costInr === 'number' ? d.costInr : undefined,
            createdAt: timestampToIso(d.createdAt),
          } as FarmActivityRecord;
        })
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  async saveFarmActivity(
    activity: Omit<FarmActivityRecord, 'id' | 'createdAt'>
  ): Promise<FarmActivityRecord> {
    const firestore = this.requireDb();
    const id = generateSafeId('act');
    const path = `farming_activities/${id}`;
    try {
      const payload = {
        id,
        ownerId: activity.ownerId,
        farmId: sanitizeString(activity.farmId, 128),
        farmName: sanitizeString(activity.farmName, 100) || 'Farm Plot',
        activityType: activity.activityType,
        date: sanitizeString(activity.date, 30) || new Date().toISOString().slice(0, 10),
        ...(activity.cropName ? { cropName: sanitizeString(activity.cropName, 80) } : {}),
        summary: sanitizeString(activity.summary, 400),
        ...(activity.quantityNote ? { quantityNote: sanitizeString(activity.quantityNote, 120) } : {}),
        ...(typeof activity.costInr === 'number' && Number.isFinite(activity.costInr) && activity.costInr >= 0
          ? { costInr: Number(activity.costInr) }
          : {}),
        createdAt: serverTimestamp(),
      };
      await setDoc(doc(firestore, 'farming_activities', id), payload);
      return {
        ...payload,
        createdAt: new Date().toISOString(),
      } as FarmActivityRecord;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  async deleteFarmActivity(activityId: string): Promise<void> {
    const firestore = this.requireDb();
    const path = `farming_activities/${activityId}`;
    try {
      await deleteDoc(doc(firestore, 'farming_activities', activityId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  async listAdminLogs(): Promise<AdminLogEntry[]> {
    const firestore = this.requireDb();
    const path = 'admin_logs';
    try {
      const snap = await getDocs(collection(firestore, path));
      return snap.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            id: d.id,
            actorId: d.actorId,
            actorEmail: d.actorEmail,
            action: d.action,
            target: d.target,
            details: d.details || '',
            createdAt: timestampToIso(d.createdAt),
          } as AdminLogEntry;
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } catch {
      return [];
    }
  }

  async saveAdminLog(entry: Omit<AdminLogEntry, 'id' | 'createdAt'>): Promise<AdminLogEntry> {
    const firestore = this.requireDb();
    const id = generateSafeId('log');
    const path = `admin_logs/${id}`;
    try {
      const payload = {
        id,
        actorId: entry.actorId,
        actorEmail: sanitizeString(entry.actorEmail, 200),
        action: sanitizeString(entry.action, 80),
        target: sanitizeString(entry.target, 160),
        details: sanitizeString(entry.details, 500),
        createdAt: serverTimestamp(),
      };
      await setDoc(doc(firestore, 'admin_logs', id), payload);
      return { ...payload, createdAt: new Date().toISOString() };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }
}

export const firestoreRepo = new FirestoreRepository();
