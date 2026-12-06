export type UserRole = 'farmer' | 'expert' | 'admin';

export type SoilType =
  | 'Alluvial'
  | 'Black Cotton'
  | 'Red Loam'
  | 'Sandy Loam'
  | 'Clay Loam'
  | 'Laterite';

export type IrrigationType =
  | 'Canal'
  | 'Borewell / Tubewell'
  | 'Drip Irrigation'
  | 'Sprinkler'
  | 'Rainfed Only';

export type CroppingSeason = 'Kharif' | 'Rabi' | 'Zaid';

export type PreferredLanguage =
  | 'English'
  | 'Hindi'
  | 'Gujarati'
  | 'Marathi'
  | 'Punjabi'
  | 'Tamil'
  | 'Telugu';

export type DataSourceMode = 'LIVE_OLLAMA' | 'RULE_BASELINE' | 'DEMO' | 'UNAVAILABLE';

export type WeatherSourceMode = 'LIVE_OPEN_METEO' | 'UNAVAILABLE' | 'DEMO';

export type ModuleType = 'crop' | 'disease' | 'yield' | 'decision';

export type SeverityLevel = 'normal' | 'moderate' | 'high';

export type AdvisoryCategory = 'weather' | 'pest' | 'soil' | 'market';

export type AdvisorySeverity = 'info' | 'warning' | 'critical';

export type FarmerNavTab =
  | 'overview'
  | 'crop'
  | 'disease'
  | 'yield'
  | 'weather'
  | 'agribot'
  | 'decision'
  | 'farms';

export type ExpertNavTab = 'expert-crops' | 'expert-advisories';

export type AdminNavTab =
  | 'admin-overview'
  | 'admin-farmers'
  | 'admin-crops'
  | 'admin-advisories'
  | 'admin-reports'
  | 'admin-setup';

export type AppNavTab = FarmerNavTab | ExpertNavTab | AdminNavTab;

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  phone?: string;
  state: string;
  district: string;
  village?: string;
  preferredLanguage?: PreferredLanguage;
  farmingExperienceYears?: number;
  createdAt: string;
  updatedAt: string;
}

export interface HarvestRecord {
  id: string;
  cropName: string;
  season: CroppingSeason;
  year: number;
  actualQuintalsPerAcre: number;
  totalQuintals: number;
  notes?: string;
}

export type FarmActivityType =
  | 'sowing'
  | 'irrigation'
  | 'fertilizer'
  | 'spraying'
  | 'harvest'
  | 'soil_test'
  | 'observation';

export interface FarmActivityRecord {
  id: string;
  farmId: string;
  farmName: string;
  ownerId: string;
  activityType: FarmActivityType;
  date: string;
  cropName?: string;
  summary: string;
  quantityNote?: string;
  costInr?: number;
  createdAt: string;
}

export interface FarmPlot {
  id: string;
  ownerId: string;
  name: string;
  district: string;
  state: string;
  latitude: number;
  longitude: number;
  areaAcres: number;
  soilType: SoilType;
  irrigationType: IrrigationType;
  season: CroppingSeason;
  currentCrop?: string;
  sowingDate?: string;
  expectedHarvestDate?: string;
  nitrogen: number;
  phosphorus: number;
  potassium: number;
  soilPh: number;
  soilTestDate?: string;
  soilTestLab?: string;
  lastIrrigationDate?: string;
  lastFertilizerNote?: string;
  previousHarvests?: HarvestRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface CropCatalogEntry {
  id: string;
  cropName: string;
  localName: string;
  season: CroppingSeason;
  preferredSoils: SoilType[];
  phMin: number;
  phMax: number;
  tempMinC: number;
  tempMaxC: number;
  rainMinMm: number;
  rainMaxMm: number;
  waterNeed: 'Low' | 'Moderate' | 'High';
  durationDays: string;
  avgYieldQuintalsPerAcre: number;
  sowingWindow: string;
  fertilizerGuidance: string;
  irrigationGuidance: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface AnalysisRecord {
  id: string;
  ownerId: string;
  farmId: string;
  farmName: string;
  moduleType: ModuleType;
  source: DataSourceMode;
  model: string;
  title: string;
  summary: string;
  severity: SeverityLevel;
  highlights?: string[];
  createdAt: string;
}

export interface WeatherRecordEntry {
  id: string;
  ownerId: string;
  locationLabel: string;
  latitude: number;
  longitude: number;
  temperatureC: number;
  humidityPct: number;
  precipitationMm: number;
  windSpeedKmh: number;
  condition: string;
  source: WeatherSourceMode;
  fetchedAt: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  ownerId: string;
  farmId?: string;
  sender: 'user' | 'assistant';
  content: string;
  source: 'USER' | DataSourceMode;
  createdAt: string;
}

export interface RegionalAdvisory {
  id: string;
  authorId: string;
  authorName: string;
  title: string;
  region: string;
  category: AdvisoryCategory;
  severity: AdvisorySeverity;
  message: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminLogEntry {
  id: string;
  actorId: string;
  actorEmail: string;
  action: string;
  target: string;
  details: string;
  createdAt: string;
}

export interface CropInput {
  nitrogen: number;
  phosphorus: number;
  potassium: number;
  soilPh: number;
  temperatureC: number;
  rainfallMm: number;
  humidityPct: number;
  areaAcres: number;
  soilType: SoilType;
  irrigationType: IrrigationType;
  season: CroppingSeason;
  district: string;
  state: string;
  modelOverride?: 'llama3.2' | 'qwen2.5';
}

export interface RecommendedCrop {
  cropName: string;
  localName: string;
  suitabilityScore: number;
  expectedYieldQuintalsPerAcre: number;
  estimatedRevenueInrPerAcre?: number;
  waterNeed: 'Low' | 'Moderate' | 'High';
  sowingWindow: string;
  durationDays: string;
  suitableConditions?: string;
  whyItFits: string;
  fertilizerTip: string;
  irrigationGuidance?: string;
}

export interface CropRecommendationResponse {
  source: DataSourceMode;
  model: string;
  notice?: string;
  limitationsNote?: string;
  summary: string;
  soilHealthNote: string;
  recommendations: RecommendedCrop[];
}

export interface DiseaseInput {
  imageBase64: string;
  mimeType: string;
  fileName: string;
  cropName: string;
  symptomsNote: string;
  district?: string;
  season?: CroppingSeason;
}

export interface DiseaseDetectionResponse {
  available: boolean;
  source: DataSourceMode;
  model: string;
  notice?: string;
  errorReason?: string;
  diseaseName: string;
  scientificName: string;
  affectedCrop: string;
  severity: SeverityLevel;
  confidenceLabel: string;
  uncertaintyNote?: string;
  plainExplanation: string;
  visibleSymptoms: string[];
  organicTreatments: string[];
  chemicalTreatments: string[];
  preventionSteps: string[];
  followUpMonitoring: string[];
  urgentAction: string;
}

export interface YieldInput {
  cropName: string;
  areaAcres: number;
  season: CroppingSeason;
  soilType: SoilType;
  irrigationType: IrrigationType;
  nitrogen: number;
  phosphorus: number;
  potassium: number;
  soilPh: number;
  expectedRainfallMm: number;
  temperatureC?: number;
  fertilizerLevel: 'Low' | 'Balanced' | 'Intensive';
  district: string;
  previousHarvestQuintalsPerAcre?: number;
  previousHarvestNotes?: string;
  modelOverride?: 'llama3.2' | 'qwen2.5';
}

export interface YieldPredictionResponse {
  source: DataSourceMode;
  model: string;
  notice?: string;
  cropName: string;
  areaAcres: number;
  predictedQuintalsPerAcre: number;
  predictedKgPerAcre: number;
  predictedTotalQuintals: number;
  predictedTotalKg: number;
  predictedTotalTonnes: number;
  estimatedGrossInr?: number;
  lowRangeQuintals: number;
  highRangeQuintals: number;
  historicalQuintalsPerAcre?: number;
  historicalTotalQuintals?: number;
  outlook: 'Favorable' | 'Moderate' | 'At Risk';
  summary: string;
  uncertaintyNote: string;
  influencingFactors: string[];
  riskIndicators: string[];
  limitingFactors: string[];
  improvementActions: string[];
}

export interface WeatherCurrent {
  temperatureC: number;
  apparentTemperatureC: number;
  humidityPct: number;
  precipitationMm: number;
  windSpeedKmh: number;
  weatherCode: number;
  condition: string;
  conditionIcon: 'sun' | 'partly-cloudy' | 'cloud' | 'rain' | 'storm' | 'fog';
  soilMoisture: number | null;
  observedAt: string;
}

export interface WeatherDayForecast {
  date: string;
  dayLabel: string;
  tempMaxC: number;
  tempMinC: number;
  precipitationMm: number;
  precipitationProbPct: number;
  windMaxKmh: number;
  uvIndexMax: number;
  weatherCode: number;
  condition: string;
  conditionIcon: 'sun' | 'partly-cloudy' | 'cloud' | 'rain' | 'storm' | 'fog';
}

export interface WeatherAlert {
  id: string;
  severity: 'info' | 'warning' | 'critical';
  category?: 'irrigation' | 'rainfall' | 'heat' | 'spraying' | 'frost' | 'disease' | 'general';
  title: string;
  action: string;
  metric: string;
}

export interface WeatherReport {
  source: WeatherSourceMode;
  providerLabel: string;
  fetchedAt: string;
  notice?: string;
  locationLabel: string;
  latitude: number;
  longitude: number;
  timezone: string;
  current: WeatherCurrent;
  daily: WeatherDayForecast[];
  alerts: WeatherAlert[];
  sprayWindowSuitable: boolean;
  sprayWindowSummary: string;
}

export interface GeocodeResult {
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
  label: string;
}

export interface DecisionInput {
  farm: Pick<
    FarmPlot,
    | 'name'
    | 'district'
    | 'state'
    | 'areaAcres'
    | 'soilType'
    | 'irrigationType'
    | 'season'
    | 'currentCrop'
    | 'nitrogen'
    | 'phosphorus'
    | 'potassium'
    | 'soilPh'
  >;
  weatherSummary: string;
  weatherSource: WeatherSourceMode;
  recentDiseaseNote: string;
  recentYieldNote?: string;
  recentActivitiesNote?: string;
  farmerGoal: string;
  modelOverride?: 'llama3.2' | 'qwen2.5';
}

export interface DecisionActionBlock {
  area: 'Irrigation Plan' | 'Fertilizer & Soil' | 'Pest & Disease Watch' | 'Harvest & Market';
  priority: 'Immediate' | 'This Week' | 'Monitor';
  headline: string;
  reasoning: string;
  evidenceTag: 'Verified Plot Data' | 'Live Weather Signal' | 'AI / Rule Advisory';
  steps: string[];
}

export interface DecisionPlanResponse {
  source: DataSourceMode;
  model: string;
  notice?: string;
  uncertaintyNote?: string;
  planTitle: string;
  executiveSummary: string;
  riskLevel: SeverityLevel;
  riskIndicators: string[];
  actionBlocks: DecisionActionBlock[];
  sevenDaySchedule: { day: string; task: string }[];
}

export interface ChatRequestInput {
  message: string;
  language?: 'English' | 'Hindi' | 'Gujarati';
  modelOverride?: 'llama3.2' | 'qwen2.5';
  history: { sender: 'user' | 'assistant'; content: string }[];
  farmContext?: {
    name: string;
    district: string;
    state: string;
    areaAcres: number;
    soilType: SoilType;
    irrigationType: IrrigationType;
    season: CroppingSeason;
    currentCrop?: string;
    soilPh: number;
    nitrogen?: number;
    phosphorus?: number;
    potassium?: number;
  };
}

export interface ChatResponse {
  source: DataSourceMode;
  model: string;
  notice?: string;
  reply: string;
}

export interface SystemStatusResponse {
  status: 'ok' | 'degraded';
  ollamaConfigured: boolean;
  ollamaHost: string;
  textModel: string;
  alternativeTextModel: string;
  visionModel: string;
  weatherProvider: string;
  firebaseConfigPresent: boolean;
  uptimeSeconds: number;
  serverTime: string;
}

export interface ServerErrorLogEntry {
  id: string;
  timestamp: string;
  route: string;
  status: number;
  message: string;
}

export interface AdminTelemetryResponse {
  status: 'ok' | 'degraded';
  uptimeSeconds: number;
  requestsTotal: number;
  moduleUsage: {
    crop: number;
    disease: number;
    yield: number;
    chat: number;
    decision: number;
    weather: number;
  };
  aiStatus: {
    configured: boolean;
    host: string;
    textModel: string;
    alternativeTextModel: string;
    visionModel: string;
    visionSupported: boolean | null;
    lastCheckedAt: string | null;
    lastError: string | null;
  };
  weatherStatus: {
    provider: string;
    lastStatus: 'ok' | 'error' | 'untested';
    lastCheckedAt: string | null;
    lastError: string | null;
  };
  recentErrors: ServerErrorLogEntry[];
  serverTime: string;
}
