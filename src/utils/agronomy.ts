import type {
  AdvisoryCategory,
  AdvisorySeverity,
  ChatRequestInput,
  ChatResponse,
  CropInput,
  CropRecommendationResponse,
  CroppingSeason,
  DecisionInput,
  DecisionPlanResponse,
  DiseaseDetectionResponse,
  DiseaseInput,
  FarmPlot,
  RecommendedCrop,
  SoilType,
  WeatherAlert,
  WeatherCurrent,
  WeatherDayForecast,
  WeatherReport,
  YieldInput,
  YieldPredictionResponse,
} from '../types/agrismart.ts';

export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export function generateSafeId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'rec';
  return `${cleanPrefix}_${Date.now().toString(36)}_${randomPart}`;
}

export function sanitizeString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

export function clampNumber(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

export function validateFarmInput(
  input: Partial<FarmPlot>
): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const name = sanitizeString(input.name, 100);
  const district = sanitizeString(input.district, 80);
  const state = sanitizeString(input.state, 80);

  if (name.length < 2) errors.name = 'Enter a farm plot name (at least 2 characters).';
  if (district.length < 2) errors.district = 'Enter your district or taluka.';
  if (state.length < 2) errors.state = 'Select or enter your state.';

  const acres = Number(input.areaAcres);
  if (!Number.isFinite(acres) || acres < 0.05 || acres > 50000) {
    errors.areaAcres = 'Enter a valid area between 0.05 and 50,000 acres.';
  }

  const ph = Number(input.soilPh);
  if (!Number.isFinite(ph) || ph < 3.0 || ph > 10.0) {
    errors.soilPh = 'Soil pH must be between 3.0 and 10.0.';
  }

  const n = Number(input.nitrogen);
  const p = Number(input.phosphorus);
  const k = Number(input.potassium);
  if (!Number.isFinite(n) || n < 0 || n > 300) errors.nitrogen = 'Nitrogen must be 0–300 kg/ha.';
  if (!Number.isFinite(p) || p < 0 || p > 300) errors.phosphorus = 'Phosphorus must be 0–300 kg/ha.';
  if (!Number.isFinite(k) || k < 0 || k > 400) errors.potassium = 'Potassium must be 0–400 kg/ha.';

  const lat = Number(input.latitude);
  const lon = Number(input.longitude);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) errors.latitude = 'Latitude must be -90 to 90.';
  if (!Number.isFinite(lon) || lon < -180 || lon > 180) errors.longitude = 'Longitude must be -180 to 180.';

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateCropInput(
  input: Partial<CropInput>
): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const n = Number(input.nitrogen);
  const p = Number(input.phosphorus);
  const k = Number(input.potassium);
  const ph = Number(input.soilPh);
  const temp = Number(input.temperatureC);
  const rain = Number(input.rainfallMm);
  const hum = Number(input.humidityPct);
  const acres = Number(input.areaAcres);

  if (!Number.isFinite(n) || n < 0 || n > 300) errors.nitrogen = 'Nitrogen must be 0–300 kg/ha.';
  if (!Number.isFinite(p) || p < 0 || p > 300) errors.phosphorus = 'Phosphorus must be 0–300 kg/ha.';
  if (!Number.isFinite(k) || k < 0 || k > 400) errors.potassium = 'Potassium must be 0–400 kg/ha.';
  if (!Number.isFinite(ph) || ph < 3.0 || ph > 10.0) errors.soilPh = 'Soil pH must be 3.0–10.0.';
  if (!Number.isFinite(temp) || temp < -5 || temp > 55) errors.temperatureC = 'Temperature must be -5 to 55 °C.';
  if (!Number.isFinite(rain) || rain < 0 || rain > 5000) errors.rainfallMm = 'Seasonal rainfall must be 0–5000 mm.';
  if (!Number.isFinite(hum) || hum < 5 || hum > 100) errors.humidityPct = 'Humidity must be 5–100%.';
  if (!Number.isFinite(acres) || acres < 0.05 || acres > 50000) errors.areaAcres = 'Area must be at least 0.05 acres.';

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateYieldInput(
  input: Partial<YieldInput>
): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  if (sanitizeString(input.cropName, 80).length < 2) {
    errors.cropName = 'Select or enter a crop name.';
  }
  const acres = Number(input.areaAcres);
  if (!Number.isFinite(acres) || acres < 0.05 || acres > 50000) {
    errors.areaAcres = 'Enter a valid plot area in acres.';
  }
  const ph = Number(input.soilPh);
  if (!Number.isFinite(ph) || ph < 3.0 || ph > 10.0) {
    errors.soilPh = 'Soil pH must be between 3.0 and 10.0.';
  }
  const rain = Number(input.expectedRainfallMm);
  if (!Number.isFinite(rain) || rain < 0 || rain > 5000) {
    errors.expectedRainfallMm = 'Rainfall must be 0–5000 mm.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateImageUpload(
  mimeType: string,
  byteSize: number
): { valid: boolean; error?: string } {
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(mimeType as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
    return { valid: false, error: 'Please upload a JPEG, PNG, or WebP leaf photo.' };
  }
  if (!Number.isFinite(byteSize) || byteSize <= 0) {
    return { valid: false, error: 'The uploaded image appears empty.' };
  }
  if (byteSize > MAX_IMAGE_BYTES) {
    return { valid: false, error: 'Image must be 5 MB or smaller. Please compress or retake.' };
  }
  return { valid: true };
}

export function validateAdvisoryInput(input: {
  title?: string;
  region?: string;
  category?: AdvisoryCategory;
  severity?: AdvisorySeverity;
  message?: string;
}): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  if (sanitizeString(input.title, 140).length < 3) {
    errors.title = 'Advisory title must be at least 3 characters.';
  }
  if (sanitizeString(input.region, 100).length < 2) {
    errors.region = 'Enter target district or state (e.g., Anand, Gujarat).';
  }
  if (sanitizeString(input.message, 1200).length < 5) {
    errors.message = 'Provide clear guidance for farmers (at least 5 characters).';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

// --- Indian Crop Profile Knowledge Base (Deterministic Rule Baseline Mode) ---

interface CropAgronomyProfile {
  cropName: string;
  localName: string;
  seasons: CroppingSeason[];
  preferredSoils: SoilType[];
  phRange: [number, number];
  tempRange: [number, number];
  rainRange: [number, number];
  waterNeed: 'Low' | 'Moderate' | 'High';
  baseQuintalsPerAcre: number;
  approxInrPerQuintal: number;
  sowingWindow: string;
  durationDays: string;
  fertilizerTip: string;
  irrigationGuidance: string;
  fitNote: string;
}

const SOUTH_ASIA_CROPS: CropAgronomyProfile[] = [
  {
    cropName: 'Basmati Paddy (Rice)',
    localName: 'Dhan / Basmati',
    seasons: ['Kharif'],
    preferredSoils: ['Alluvial', 'Clay Loam'],
    phRange: [5.5, 7.5],
    tempRange: [22, 36],
    rainRange: [750, 2200],
    waterNeed: 'High',
    baseQuintalsPerAcre: 19.5,
    approxInrPerQuintal: 3200,
    sowingWindow: 'June 15 – July 25',
    durationDays: '125–140 days',
    fertilizerTip: 'Apply basal DAP + Potash before puddling, and split Urea in 3 doses at 21 and 42 days.',
    irrigationGuidance: 'Maintain 2–5 cm shallow water during vegetative stage; drain 10 days before harvest.',
    fitNote: 'Thrives in warm Kharif humidity with canal or borewell water assurance.',
  },
  {
    cropName: 'Bt Cotton',
    localName: 'Kapas',
    seasons: ['Kharif'],
    preferredSoils: ['Black Cotton', 'Alluvial', 'Red Loam'],
    phRange: [6.0, 8.2],
    tempRange: [24, 38],
    rainRange: [450, 1100],
    waterNeed: 'Moderate',
    baseQuintalsPerAcre: 9.8,
    approxInrPerQuintal: 7100,
    sowingWindow: 'May 20 – July 10',
    durationDays: '150–170 days',
    fertilizerTip: 'Use neem-coated Urea with 2% Magnesium Sulphate foliar spray during boll formation.',
    irrigationGuidance: 'Avoid waterlogging; irrigate at square formation, flowering, and boll development.',
    fitNote: 'Deep moisture-retaining Black Cotton and Alluvial soils support strong boll retention.',
  },
  {
    cropName: 'Groundnut',
    localName: 'Moongfali / Singdana',
    seasons: ['Kharif', 'Zaid'],
    preferredSoils: ['Sandy Loam', 'Red Loam', 'Alluvial'],
    phRange: [6.0, 7.5],
    tempRange: [24, 35],
    rainRange: [400, 950],
    waterNeed: 'Low',
    baseQuintalsPerAcre: 8.6,
    approxInrPerQuintal: 6400,
    sowingWindow: 'June 15 – July 15 (Kharif)',
    durationDays: '105–120 days',
    fertilizerTip: 'Apply Gypsum (200 kg/acre) at pegging stage for well-filled pods.',
    irrigationGuidance: 'Critical moisture needed at pegging and pod development; avoid standing water.',
    fitNote: 'Fixes atmospheric nitrogen naturally and suits lighter well-drained soils.',
  },
  {
    cropName: 'Wheat (HD-2967 / GW-496)',
    localName: 'Gehu',
    seasons: ['Rabi'],
    preferredSoils: ['Alluvial', 'Clay Loam', 'Black Cotton'],
    phRange: [6.2, 7.8],
    tempRange: [12, 26],
    rainRange: [50, 450],
    waterNeed: 'Moderate',
    baseQuintalsPerAcre: 18.2,
    approxInrPerQuintal: 2425,
    sowingWindow: 'November 1 – November 30',
    durationDays: '115–130 days',
    fertilizerTip: 'Give first irrigation at Crown Root Initiation (21 days) alongside top-dressed Urea.',
    irrigationGuidance: 'Schedule 4–5 irrigations at CRI (21d), tillering, jointing, flowering, and milk stage.',
    fitNote: 'Cool Rabi nights promote dense grain filling and strong market demand.',
  },
  {
    cropName: 'Indian Mustard',
    localName: 'Sarson / Rai',
    seasons: ['Rabi'],
    preferredSoils: ['Sandy Loam', 'Alluvial', 'Red Loam'],
    phRange: [6.0, 8.0],
    tempRange: [10, 26],
    rainRange: [30, 350],
    waterNeed: 'Low',
    baseQuintalsPerAcre: 7.4,
    approxInrPerQuintal: 5650,
    sowingWindow: 'October 10 – November 10',
    durationDays: '110–125 days',
    fertilizerTip: 'Include Sulphur (Single Super Phosphate) to raise seed oil content by 2–3%.',
    irrigationGuidance: 'Requires only 2 irrigations: first at pre-flowering (30–35d) and second at siliqua filling.',
    fitNote: 'Low irrigation requirement makes Mustard dependable in winter with just 2–3 irrigations.',
  },
  {
    cropName: 'Chickpea (Desi Chana)',
    localName: 'Chana',
    seasons: ['Rabi'],
    preferredSoils: ['Black Cotton', 'Clay Loam', 'Sandy Loam'],
    phRange: [6.0, 8.0],
    tempRange: [12, 27],
    rainRange: [25, 300],
    waterNeed: 'Low',
    baseQuintalsPerAcre: 7.8,
    approxInrPerQuintal: 5440,
    sowingWindow: 'October 15 – November 20',
    durationDays: '100–115 days',
    fertilizerTip: 'Treat seed with Rhizobium culture before sowing; avoid excess Nitrogen.',
    irrigationGuidance: 'One light irrigation before flowering and one at pod filling if winter rains fail.',
    fitNote: 'Improves soil fertility for the next season and tolerates residual winter soil moisture.',
  },
  {
    cropName: 'Green Gram (Moong Dal)',
    localName: 'Moong',
    seasons: ['Zaid', 'Kharif'],
    preferredSoils: ['Sandy Loam', 'Alluvial', 'Red Loam'],
    phRange: [6.2, 7.8],
    tempRange: [25, 39],
    rainRange: [150, 650],
    waterNeed: 'Low',
    baseQuintalsPerAcre: 4.5,
    approxInrPerQuintal: 8558,
    sowingWindow: 'March 1 – April 10 (Zaid)',
    durationDays: '60–70 days',
    fertilizerTip: 'Basal DAP (40 kg/acre) plus 2% DAP spray at flowering boosts pod count.',
    irrigationGuidance: 'Give light irrigations every 10–12 days in summer Zaid; stop before pod ripening.',
    fitNote: 'Short 65-day cycle fits summer Zaid gap between Rabi harvest and Monsoon sowing.',
  },
  {
    cropName: 'Pearl Millet (Bajra)',
    localName: 'Bajra',
    seasons: ['Kharif', 'Zaid'],
    preferredSoils: ['Sandy Loam', 'Red Loam', 'Laterite'],
    phRange: [5.8, 8.3],
    tempRange: [26, 42],
    rainRange: [200, 650],
    waterNeed: 'Low',
    baseQuintalsPerAcre: 10.5,
    approxInrPerQuintal: 2625,
    sowingWindow: 'June 20 – July 20 / March (Zaid)',
    durationDays: '75–85 days',
    fertilizerTip: 'Apply Zinc Sulphate (10 kg/acre) if light sandy soils show pale upper leaves.',
    irrigationGuidance: 'Mostly rainfed in Kharif; give protective irrigation at earhead emergence during dry spells.',
    fitNote: 'Highly heat- and drought-resilient grain + valuable dry fodder for livestock.',
  },
  {
    cropName: 'Hybrid Maize',
    localName: 'Makka',
    seasons: ['Kharif', 'Rabi', 'Zaid'],
    preferredSoils: ['Alluvial', 'Red Loam', 'Clay Loam'],
    phRange: [5.8, 7.6],
    tempRange: [18, 35],
    rainRange: [350, 1000],
    waterNeed: 'Moderate',
    baseQuintalsPerAcre: 22.0,
    approxInrPerQuintal: 2225,
    sowingWindow: 'June 15 – July 15 / Oct 20 – Nov 20',
    durationDays: '95–110 days',
    fertilizerTip: 'Never allow standing water in furrows; side-dress Urea at knee-high stage.',
    irrigationGuidance: 'Critical stages are knee-high, tasseling, and silking; ensure ridge-furrow drainage.',
    fitNote: 'Versatile high-output cereal with steady poultry and dairy feed demand.',
  },
  {
    cropName: 'Tomato (Hybrid)',
    localName: 'Tamatar',
    seasons: ['Rabi', 'Kharif', 'Zaid'],
    preferredSoils: ['Red Loam', 'Sandy Loam', 'Alluvial'],
    phRange: [6.0, 7.2],
    tempRange: [18, 32],
    rainRange: [250, 900],
    waterNeed: 'Moderate',
    baseQuintalsPerAcre: 95.0,
    approxInrPerQuintal: 1400,
    sowingWindow: 'Year-round nursery (best Aug–Nov)',
    durationDays: '110–130 days',
    fertilizerTip: 'Use drip fertigation with Calcium Nitrate to prevent blossom-end rot.',
    irrigationGuidance: 'Drip irrigation every 2–3 days keeps soil moist without wetting lower foliage.',
    fitNote: 'High per-acre output when paired with drip irrigation and mulching.',
  },
];

export const CROP_LIMITATIONS_DISCLAIMER =
  'Estimate only: Recommendations are generated from user-entered soil and weather values, not verified laboratory soil tests. Confirm local seed variety, spacing, and input doses with your district Krishi Vigyan Kendra (KVK) before major purchases.';

export function computeDemoCropRecommendation(input: CropInput): CropRecommendationResponse {
  const scored: { profile: CropAgronomyProfile; score: number }[] = SOUTH_ASIA_CROPS.map(
    (crop) => {
      let score = 50;
      if (crop.seasons.includes(input.season)) score += 22;
      else score -= 18;

      if (crop.preferredSoils.includes(input.soilType)) score += 12;

      if (input.soilPh >= crop.phRange[0] && input.soilPh <= crop.phRange[1]) {
        score += 10;
      } else {
        score -= 8;
      }

      if (input.temperatureC >= crop.tempRange[0] && input.temperatureC <= crop.tempRange[1]) {
        score += 8;
      } else {
        score -= 7;
      }

      if (input.rainfallMm >= crop.rainRange[0] && input.rainfallMm <= crop.rainRange[1]) {
        score += 7;
      } else if (input.irrigationType === 'Rainfed Only' && crop.waterNeed === 'High') {
        score -= 22;
      } else if (
        (input.irrigationType === 'Drip Irrigation' || input.irrigationType === 'Canal') &&
        crop.waterNeed !== 'Low'
      ) {
        score += 5;
      }

      if (crop.cropName.includes('Rice') || crop.cropName.includes('Wheat') || crop.cropName.includes('Maize')) {
        if (input.nitrogen >= 70) score += 4;
      } else if (crop.cropName.includes('Groundnut') || crop.cropName.includes('Chickpea') || crop.cropName.includes('Green Gram')) {
        if (input.nitrogen <= 85) score += 5;
      }

      return { profile: crop, score: Math.round(clampNumber(score, 42, 97)) };
    }
  ).sort((a, b) => b.score - a.score);

  const topThree: RecommendedCrop[] = scored.slice(0, 3).map(({ profile, score }) => {
    const estYield = Number((profile.baseQuintalsPerAcre * (0.85 + (score / 100) * 0.25)).toFixed(1));
    return {
      cropName: profile.cropName,
      localName: profile.localName,
      suitabilityScore: score,
      expectedYieldQuintalsPerAcre: estYield,
      estimatedRevenueInrPerAcre: Math.round(estYield * profile.approxInrPerQuintal),
      waterNeed: profile.waterNeed,
      sowingWindow: profile.sowingWindow,
      durationDays: profile.durationDays,
      suitableConditions: `pH ${profile.phRange[0]}–${profile.phRange[1]}, ${profile.tempRange[0]}–${profile.tempRange[1]} °C, ${profile.preferredSoils.join('/')} soil`,
      whyItFits: `${profile.fitNote} Matched for ${input.soilType} soil (pH ${input.soilPh}) in ${input.season} season.`,
      fertilizerTip: profile.fertilizerTip,
      irrigationGuidance: profile.irrigationGuidance,
    };
  });

  const phNote =
    input.soilPh < 6.0
      ? `Soil is slightly acidic (pH ${input.soilPh}). Apply agricultural lime (200 kg/acre) before sowing.`
      : input.soilPh > 7.9
        ? `Soil is alkaline (pH ${input.soilPh}). Incorporate gypsum and well-rotted farmyard manure (FYM) to improve nutrient uptake.`
        : `Soil pH (${input.soilPh}) is in the healthy neutral range for nutrient availability.`;

  const npkNote =
    input.nitrogen < 55
      ? 'Nitrogen is on the lower side — include compost/FYM or leguminous rotation.'
      : 'Nitrogen reserves are adequate for early vegetative growth.';

  return {
    source: 'RULE_BASELINE',
    model: 'agrismart-indian-agronomy-rules-v2',
    notice:
      'Rule-Based Agronomy Baseline: Live Ollama AI is not configured or unreachable, so these rankings come from deterministic Indian agronomy rules — not live AI inference.',
    limitationsNote: CROP_LIMITATIONS_DISCLAIMER,
    summary: `For ${input.areaAcres} acres of ${input.soilType} soil in ${input.district || 'your district'}, ${input.state || 'India'} during ${input.season}, ${topThree[0].cropName} is the highest rule-matched option followed by ${topThree[1].cropName}.`,
    soilHealthNote: `${phNote} ${npkNote}`,
    recommendations: topThree,
  };
}

export function computeDemoYieldPrediction(input: YieldInput): YieldPredictionResponse {
  const matched = SOUTH_ASIA_CROPS.find((c) =>
    c.cropName.toLowerCase().includes(input.cropName.toLowerCase().split(' ')[0])
  );
  const basePerAcre = matched ? matched.baseQuintalsPerAcre : 14.0;

  let multiplier = 1.0;
  const limitingFactors: string[] = [];
  const influencingFactors: string[] = [];
  const riskIndicators: string[] = [];
  const improvementActions: string[] = [];

  if (input.soilPh < 5.8 || input.soilPh > 8.2) {
    multiplier -= 0.12;
    limitingFactors.push(`Soil pH (${input.soilPh}) is outside the optimal 6.0–7.8 band.`);
    riskIndicators.push('Nutrient lock-up risk from suboptimal soil pH');
    improvementActions.push(
      input.soilPh < 5.8
        ? 'Apply agricultural lime at 150–200 kg/acre prior to land preparation.'
        : 'Add gypsum and organic compost (3–4 tonnes/acre) to reduce alkalinity.'
    );
  } else {
    influencingFactors.push(`Soil pH (${input.soilPh}) supports balanced nutrient uptake`);
  }

  if (input.nitrogen < 50) {
    multiplier -= 0.1;
    limitingFactors.push(`Low Nitrogen (${input.nitrogen} kg/ha) may restrict leaf canopy growth.`);
    riskIndicators.push('Vegetative vigor deficit from low Nitrogen');
    improvementActions.push('Split nitrogen application in 2–3 doses using neem-coated Urea.');
  } else if (input.nitrogen >= 75) {
    multiplier += 0.05;
    influencingFactors.push(`Adequate Nitrogen (${input.nitrogen} kg/ha) supports canopy growth`);
  }

  if (input.phosphorus < 25) {
    multiplier -= 0.06;
    limitingFactors.push(`Low Phosphorus (${input.phosphorus} kg/ha) can slow early root development.`);
    improvementActions.push('Band-place DAP or SSP near the root zone at sowing.');
  }

  if (input.irrigationType === 'Drip Irrigation') {
    multiplier += 0.12;
    influencingFactors.push('Drip irrigation improves water-use efficiency and pod/grain uniformity');
  } else if (input.irrigationType === 'Canal' || input.irrigationType === 'Borewell / Tubewell') {
    multiplier += 0.04;
    influencingFactors.push(`${input.irrigationType} provides reliable supplemental moisture`);
  } else if (input.irrigationType === 'Rainfed Only' && input.expectedRainfallMm < 400) {
    multiplier -= 0.18;
    limitingFactors.push(`Rainfed plot with limited expected rainfall (${input.expectedRainfallMm} mm).`);
    riskIndicators.push('High moisture-stress risk during flowering/grain filling');
    improvementActions.push('Use crop residue mulching and ridge-furrow sowing to conserve moisture.');
  }

  if (input.fertilizerLevel === 'Balanced') {
    multiplier += 0.06;
    influencingFactors.push('Balanced NPK fertilizer program');
  }
  if (input.fertilizerLevel === 'Intensive') {
    multiplier += 0.09;
    influencingFactors.push('Intensive fertilizer + micronutrient support');
  }
  if (input.fertilizerLevel === 'Low') {
    multiplier -= 0.1;
    limitingFactors.push('Low fertilizer input limits peak grain/pod filling.');
    riskIndicators.push('Sub-potential grain weight due to low nutrient supplementation');
    improvementActions.push('Adopt soil-test-based balanced NPK plus micronutrients (Zinc/Boron).');
  }

  if (matched && !matched.seasons.includes(input.season)) {
    multiplier -= 0.16;
    limitingFactors.push(`${input.cropName} is off-season for ${input.season} in most Indian belts.`);
    riskIndicators.push(`Off-season heat/cold mismatch for ${input.season}`);
    improvementActions.push(`Consider varieties specifically bred for ${input.season} planting.`);
  }

  // Blend lightly with farmer's historical harvest record if provided, while keeping both distinct
  let historicalPerAcre: number | undefined;
  let historicalTotal: number | undefined;
  if (
    typeof input.previousHarvestQuintalsPerAcre === 'number' &&
    Number.isFinite(input.previousHarvestQuintalsPerAcre) &&
    input.previousHarvestQuintalsPerAcre > 0
  ) {
    historicalPerAcre = Number(input.previousHarvestQuintalsPerAcre.toFixed(1));
    historicalTotal = Number((historicalPerAcre * input.areaAcres).toFixed(1));
    influencingFactors.push(`Previous recorded harvest baseline: ${historicalPerAcre} qtl/acre`);
  }

  if (improvementActions.length < 2) {
    improvementActions.push('Schedule critical-stage irrigation during flowering and grain/pod filling.');
    improvementActions.push('Inspect field borders weekly for early pest or fungal patches.');
  }
  if (limitingFactors.length === 0) {
    limitingFactors.push('No major soil or irrigation bottlenecks detected for this configuration.');
  }
  if (riskIndicators.length === 0) {
    riskIndicators.push('Moderate seasonal weather variability (monsoon timing / heat waves)');
  }

  const rulePerAcre = basePerAcre * multiplier;
  const blendedPerAcre = historicalPerAcre ? rulePerAcre * 0.65 + historicalPerAcre * 0.35 : rulePerAcre;
  const perAcre = Number(clampNumber(blendedPerAcre, 2.5, 160).toFixed(1));
  const kgPerAcre = Math.round(perAcre * 100);
  const totalQuintals = Number((perAcre * input.areaAcres).toFixed(1));
  const totalKg = Math.round(totalQuintals * 100);
  const totalTonnes = Number((totalQuintals / 10).toFixed(2));
  const estimatedGrossInr = matched ? Math.round(totalQuintals * matched.approxInrPerQuintal) : undefined;
  const lowRange = Number((totalQuintals * 0.88).toFixed(1));
  const highRange = Number((totalQuintals * 1.12).toFixed(1));

  const outlook: 'Favorable' | 'Moderate' | 'At Risk' =
    multiplier >= 1.03 ? 'Favorable' : multiplier >= 0.85 ? 'Moderate' : 'At Risk';

  return {
    source: 'RULE_BASELINE',
    model: 'agrismart-indian-yield-rules-v2',
    notice:
      'Rule-Based Yield Baseline: Calculated using Indian crop baseline curves because live Ollama AI is unavailable. Actual yield depends on seed variety, rainfall distribution, and pest control.',
    cropName: input.cropName,
    areaAcres: input.areaAcres,
    predictedQuintalsPerAcre: perAcre,
    predictedKgPerAcre: kgPerAcre,
    predictedTotalQuintals: totalQuintals,
    predictedTotalKg: totalKg,
    predictedTotalTonnes: totalTonnes,
    ...(estimatedGrossInr !== undefined ? { estimatedGrossInr } : {}),
    lowRangeQuintals: lowRange,
    highRangeQuintals: highRange,
    ...(historicalPerAcre !== undefined ? { historicalQuintalsPerAcre: historicalPerAcre } : {}),
    ...(historicalTotal !== undefined ? { historicalTotalQuintals: historicalTotal } : {}),
    outlook,
    summary: `Estimated future harvest for ${input.areaAcres} acres of ${input.cropName} (${input.season}) is ${totalQuintals} quintals (${totalKg.toLocaleString('en-IN')} kg / ${totalTonnes} t), or ${perAcre} qtl/acre (${kgPerAcre} kg/acre).`,
    uncertaintyNote:
      'Forecast is an agronomic estimate (±12% range) based on entered soil, irrigation, and rainfall inputs — not a guaranteed harvest contract.',
    influencingFactors,
    riskIndicators,
    limitingFactors,
    improvementActions,
  };
}

export function computeDiseaseUnavailableResponse(
  input: DiseaseInput,
  reason: string
): DiseaseDetectionResponse {
  return {
    available: false,
    source: 'UNAVAILABLE',
    model: 'llama3.2-vision (unavailable)',
    errorReason: reason,
    notice: reason,
    diseaseName: 'Visual AI Diagnosis Unavailable',
    scientificName: 'Not analyzed',
    affectedCrop: input.cropName || 'Crop Leaf',
    severity: 'moderate',
    confidenceLabel: 'Unavailable — photo was not analyzed by Vision AI',
    uncertaintyNote:
      'No automated disease identification was performed because the configured Vision AI endpoint is unavailable or does not support image analysis. Do not apply chemical pesticides based solely on unverified guesses.',
    plainExplanation:
      'We could not inspect your leaf photo right now because live Llama 3.2 Vision is not connected. Please retry once the AI service is configured, or share a clear daylight photo with your local Krishi Vigyan Kendra (KVK) agronomist.',
    visibleSymptoms: [],
    organicTreatments: [],
    chemicalTreatments: [],
    preventionSteps: [
      'Avoid overhead evening irrigation so leaf surfaces stay dry overnight.',
      'Isolate or mark affected plants and inspect the underside of nearby leaves in daylight.',
      'Ensure clean field tools and avoid walking from wet diseased patches into healthy rows.',
    ],
    followUpMonitoring: [
      'Take a close-up photo in natural morning light against a plain background and retry.',
      'Check if spots expand or spread to neighboring plants over the next 48 hours.',
    ],
    urgentAction: 'Retry when Vision AI is online, or consult your nearest KVK / agriculture officer before spraying.',
  };
}

export function computeDemoDiseaseDiagnosis(input: DiseaseInput): DiseaseDetectionResponse {
  return computeDiseaseUnavailableResponse(
    input,
    'Llama 3.2 Vision is not configured on the server (OLLAMA_API_KEY missing). AgriSmart does not fabricate leaf disease diagnoses without real image analysis.'
  );
}

export function computeDemoDecisionPlan(input: DecisionInput): DecisionPlanResponse {
  const { farm, weatherSummary, recentDiseaseNote, recentYieldNote, farmerGoal } = input;
  const hasDiseaseRisk = Boolean(
    recentDiseaseNote &&
      !recentDiseaseNote.toLowerCase().includes('none') &&
      !recentDiseaseNote.toLowerCase().includes('unavailable')
  );
  const hotWeather = weatherSummary.toLowerCase().includes('heat') || weatherSummary.includes('38');
  const heavyRain =
    weatherSummary.toLowerCase().includes('heavy rain') || weatherSummary.toLowerCase().includes('storm');

  const riskLevel: 'normal' | 'moderate' | 'high' =
    heavyRain || hasDiseaseRisk ? 'high' : hotWeather ? 'moderate' : 'normal';

  const riskIndicators: string[] = [];
  if (heavyRain) riskIndicators.push('Heavy rainfall / waterlogging risk in current weather forecast');
  if (hotWeather) riskIndicators.push('High-temperature evapotranspiration stress');
  if (hasDiseaseRisk) riskIndicators.push(`Active pest/disease watch: ${recentDiseaseNote.slice(0, 80)}`);
  if (farm.nitrogen < 55) riskIndicators.push(`Low baseline Nitrogen (${farm.nitrogen} kg/ha)`);
  if (farm.soilPh < 6.0 || farm.soilPh > 7.9) riskIndicators.push(`Soil pH (${farm.soilPh}) outside neutral 6.0–7.8 band`);
  if (riskIndicators.length === 0) riskIndicators.push('No acute field risk detected; maintain routine weekly scouting');

  return {
    source: 'RULE_BASELINE',
    model: 'agrismart-indian-decision-rules-v2',
    notice:
      'Rule-Based Decision Plan: Generated deterministically from your saved farm profile, weather summary, and recent history because live Ollama AI is unavailable.',
    uncertaintyNote:
      'Recommendations synthesize your recorded field data and current weather. Verify spray chemical choices and dosages with a local KVK agronomist.',
    planTitle: `7-Day Field Action Plan — ${farm.name} (${farm.season})`,
    executiveSummary: `Synthesized for ${farm.areaAcres} acres of ${farm.soilType} soil (${farm.currentCrop || 'planned crop'}) in ${farm.district}, ${farm.state}. Focus: ${farmerGoal || 'protecting yield and balancing soil moisture'}. Weather (${input.weatherSource === 'LIVE_OPEN_METEO' ? 'Live Open-Meteo' : 'Unavailable'}): ${weatherSummary}${recentYieldNote ? ` Yield context: ${recentYieldNote}` : ''}`,
    riskLevel,
    riskIndicators,
    actionBlocks: [
      {
        area: 'Irrigation Plan',
        priority: heavyRain || hotWeather ? 'Immediate' : 'This Week',
        headline: heavyRain
          ? 'Pause irrigation and clear field drainage channels'
          : hotWeather
            ? 'Shift irrigation to early morning (5:30–8:00 AM)'
            : `Maintain scheduled ${farm.irrigationType} moisture cycle`,
        reasoning: heavyRain
          ? 'Forecast shows heavy rain/storm risk; standing water damages root aeration.'
          : hotWeather
            ? 'Morning watering reduces evaporation loss and prevents midday root heat shock.'
            : `Matched to ${farm.soilType} soil retention and ${farm.irrigationType} setup.`,
        evidenceTag: input.weatherSource === 'LIVE_OPEN_METEO' ? 'Live Weather Signal' : 'Verified Plot Data',
        steps: heavyRain
          ? [
              'Open perimeter bund outlets to prevent standing water for more than 12 hours.',
              'Hold irrigation for 4–5 days after significant rainfall.',
            ]
          : [
              `Run ${farm.irrigationType} during cooler morning hours to cut evaporation loss.`,
              'Check topsoil moisture at 4-inch depth before scheduling the next cycle.',
            ],
      },
      {
        area: 'Fertilizer & Soil',
        priority: farm.nitrogen < 55 || farm.soilPh < 6 || farm.soilPh > 8 ? 'This Week' : 'Monitor',
        headline: `Balance NPK (${farm.nitrogen}-${farm.phosphorus}-${farm.potassium}) at pH ${farm.soilPh}`,
        reasoning:
          farm.nitrogen < 55
            ? `Recorded Nitrogen (${farm.nitrogen} kg/ha) is below optimal threshold for vegetative growth.`
            : `Current NPK (${farm.nitrogen}-${farm.phosphorus}-${farm.potassium}) and pH ${farm.soilPh} indicate maintenance nutrition.`,
        evidenceTag: 'Verified Plot Data',
        steps: [
          farm.nitrogen < 55
            ? 'Apply split neem-coated Urea top-dressing after light irrigation.'
            : 'Nitrogen is adequate; avoid over-applying Urea during humid evenings.',
          farm.soilPh > 7.9
            ? 'Incorporate compost/FYM and gypsum before next sowing to ease alkalinity.'
            : 'Maintain organic matter with mulching or green manure between cycles.',
        ],
      },
      {
        area: 'Pest & Disease Watch',
        priority: hasDiseaseRisk ? 'Immediate' : 'Monitor',
        headline: hasDiseaseRisk
          ? `Follow up on recent note: ${recentDiseaseNote.slice(0, 70)}`
          : 'Walk diagonal field rows twice this week for early leaf spots or sucking pests',
        reasoning: hasDiseaseRisk
          ? 'Prior disease/pest observation requires close 48-hour follow-up scouting.'
          : 'Early trap monitoring catches whiteflies and fungal lesions before economic threshold.',
        evidenceTag: 'AI / Rule Advisory',
        steps: [
          'Inspect underside of young leaves at sunrise for whiteflies, aphids, or fungal spots.',
          'Install pheromone or yellow sticky traps (10–12/acre) before chemical spraying.',
          'Only spray when wind speed is under 15 km/h and no rain is forecast for 6 hours.',
        ],
      },
      {
        area: 'Harvest & Market',
        priority: 'Monitor',
        headline: 'Track local APMC mandi rates and keep storage moisture below 12%',
        reasoning: 'Comparing APMC/FPO quotes ahead of maturity improves net price realization in INR.',
        evidenceTag: 'AI / Rule Advisory',
        steps: [
          'Compare nearest APMC mandi and FPO buyer prices 10 days before harvest.',
          'Dry harvested grain on clean tarpaulin to avoid aflatoxin or fungal spoilage.',
        ],
      },
    ],
    sevenDaySchedule: [
      { day: 'Day 1 (Today)', task: heavyRain ? 'Inspect drainage bunds and delay spraying.' : 'Check soil moisture and inspect lower crop leaves.' },
      { day: 'Day 2', task: 'Install/check sticky traps and review nutrient foliar needs.' },
      { day: 'Day 3', task: `Scheduled ${farm.irrigationType} check + weed clearing along bunds.` },
      { day: 'Day 4', task: 'Mid-week weather alert check before any fertilizer or bio-spray.' },
      { day: 'Day 5', task: 'Record crop growth stage and update farm activity log in AgriSmart.' },
      { day: 'Day 6', task: 'Check local mandi rates and input stock for next week.' },
      { day: 'Day 7', task: 'Weekly farm walk & review next week weather forecast.' },
    ],
  };
}

export function computeDemoAgriBotReply(input: ChatRequestInput): ChatResponse {
  const q = input.message.toLowerCase();
  const ctx = input.farmContext;
  const lang = input.language || 'English';

  const disclaimer =
    lang === 'Hindi'
      ? '\n\n(नोट: यह सामान्य कृषि मार्गदर्शन है; रासायनिक छिड़काव से पहले अपने नजदीकी KVK विशेषज्ञ से पुष्टि करें।)'
      : lang === 'Gujarati'
        ? '\n\n(નોંધ: આ સામાન્ય કૃષિ માર્ગદર્શન છે; રાસાયણિક છંટકાવ પહેલાં નજીકના KVK નિષ્ણાતની સલાહ લો.)'
        : '\n\nNote: This is general advisory guidance, not a guaranteed prescription. Confirm chemical doses with your local KVK officer.';

  const plotIntro = ctx
    ? lang === 'Hindi'
      ? `आपके खेत "${ctx.name}" (${ctx.areaAcres} एकड़, ${ctx.soilType} मिट्टी, pH ${ctx.soilPh}, ${ctx.season} मौसम, ${ctx.district}) के लिए: `
      : lang === 'Gujarati'
        ? `તમારા ખેતર "${ctx.name}" (${ctx.areaAcres} એકર, ${ctx.soilType} જમીન, pH ${ctx.soilPh}, ${ctx.season} ઋતુ, ${ctx.district}) માટે: `
        : `For your plot "${ctx.name}" (${ctx.areaAcres} acres, ${ctx.soilType} soil, pH ${ctx.soilPh}, ${ctx.season} season in ${ctx.district}): `
    : '';

  let reply = '';

  if (lang === 'Hindi') {
    if (q.includes('urea') || q.includes('dap') || q.includes('fertilizer') || q.includes('खाद') || q.includes('यूरिया')) {
      reply = `${plotIntro}यूरिया (नाइट्रोजन) को एक साथ न डालकर 2–3 बार में बांटकर दें—बुवाई पर DAP व पोटाश, 21–25 दिन पर पहली टॉप-ड्रेसिंग और 45 दिन पर दूसरी। मिट्टी की सेहत के लिए 2–3 टन प्रति एकड़ सड़ी गोबर की खाद (FYM) मिलाएं।`;
    } else if (q.includes('water') || q.includes('irrigat') || q.includes('सिंचाई') || q.includes('पानी')) {
      reply = `${plotIntro}सुबह 5:30 से 8:30 बजे के बीच सिंचाई करें ताकि वाष्पीकरण कम हो और पत्तियां रात में सूखी रहें। गैर-धान फसलों में 12 घंटे से अधिक पानी खड़ा न रहने दें।`;
    } else {
      reply = `${plotIntro}"${input.message.slice(0, 70)}" के लिए सलाह:\n1. अपनी मिट्टी के pH (${ctx ? ctx.soilPh : '7.0'}) और नमी के अनुसार खाद व बुवाई तय करें।\n2. छिड़काव से पहले लाइव मौसम और हवा की गति (15 km/h से कम) जांचें।\n3. नियमित खेत निरीक्षण और गतिविधि रिकॉर्ड रखें।`;
    }
  } else if (lang === 'Gujarati') {
    if (q.includes('urea') || q.includes('dap') || q.includes('fertilizer') || q.includes('ખાતર') || q.includes('યુરિયા')) {
      reply = `${plotIntro}યુરિયા (નાઇટ્રોજન) એકસાથે આપવાને બદલે 2–3 હપ્તામાં આપો—વાવણી સમયે DAP અને પોટાશ, 21–25 દિવસે પહેલો હપ્તો અને 45 દિવસે બીજો. જમીનની ફળદ્રુપતા માટે એકર દીઠ 2–3 ટન સડેલું છાણિયું ખાતર (FYM) ઉમેરો.`;
    } else if (q.includes('water') || q.includes('irrigat') || q.includes('પિયત') || q.includes('પાણી')) {
      reply = `${plotIntro}બાષ્પીભવન ઘટાડવા સવારે 5:30 થી 8:30 વાગ્યા વચ્ચે પિયત આપો જેથી રાત્રે પાંદડાં સૂકાં રહે અને ફૂગ ન લાગે. ડાંગર સિવાયના પાકોમાં 12 કલાકથી વધુ પાણી ભરાઈ ન રહે તે જુઓ.`;
    } else {
      reply = `${plotIntro}"${input.message.slice(0, 70)}" માટે માર્ગદર્શન:\n1. જમીનના pH (${ctx ? ctx.soilPh : '7.0'}) અને ભેજ પ્રમાણે ખાતર અને વાવણીનું આયોજન કરો.\n2. દવા છંટકાવ પહેલાં જીવંત હવામાન અને પવનની ગતિ (15 km/h થી ઓછી) તપાસો.\n3. ખેતરની નિયમિત નોંધ AgriSmart માં સાચવો.`;
    }
  } else if (q.includes('fertilizer') || q.includes('urea') || q.includes('dap') || q.includes('npk')) {
    reply = `${plotIntro}Always split Nitrogen (Urea) into 2–3 doses instead of dumping it all at once—basal at sowing, first top-dress at 21–25 days, and second at 45 days. Apply DAP and Potash at sowing near the root zone, and add 2–3 tonnes/acre of well-rotted FYM compost so roots absorb nutrients smoothly.`;
  } else if (q.includes('water') || q.includes('irrigat') || q.includes('drip') || q.includes('rain')) {
    reply = `${plotIntro}Water early in the morning (5:30–8:30 AM) to save up to 25% evaporation and keep leaves dry overnight so fungus cannot spread. Check soil 4 inches deep by hand—if it forms a soft ball that crumbles gently, moisture is sufficient. Never leave water standing for more than 12 hours in non-paddy crops.`;
  } else if (q.includes('pest') || q.includes('disease') || q.includes('spot') || q.includes('yellow') || q.includes('blight') || q.includes('insect')) {
    reply = `${plotIntro}Start with Integrated Pest Management: remove heavily affected lower leaves, place 10–12 yellow sticky traps per acre, and spray Neem Oil (3 ml/litre water) in cool morning hours. If spots spread rapidly, upload a clear leaf photo in the Plant Disease Detection tab when Vision AI is active.`;
  } else if (q.includes('kharif') || q.includes('rabi') || q.includes('zaid') || q.includes('sow') || q.includes('crop')) {
    reply = `${plotIntro}Match your crop to Indian seasons and water access: Kharif (June–Oct) favors Paddy, Cotton, Groundnut, Bajra, or Maize; Rabi (Nov–Mar) favors Wheat, Mustard, and Chickpea (Chana); Zaid (Mar–Jun) suits short-duration Moong Dal, Bajra, or vegetables. Use the Crop Advisor tab for ranked quintals/acre estimates.`;
  } else {
    reply = `${plotIntro}Here is practical guidance for "${input.message.slice(0, 80)}":\n1. Base sowing and fertilizer doses on your current soil pH (${ctx ? ctx.soilPh : '6.8'}) and moisture.\n2. Check the live Weather Forecast tab before spraying or irrigating.\n3. Keep weekly field activity records so AgriSmart can track seasonal yield progress.`;
  }

  return {
    source: 'RULE_BASELINE',
    model: 'agrismart-offline-advisor-v2',
    notice:
      'Offline Advisory Mode: Live Ollama AI is not connected on the server. Showing rule-based guidance — configure OLLAMA_API_KEY for live Llama 3.2 / Qwen 2.5 responses.',
    reply: `${reply}${disclaimer}`,
  };
}

// --- Real WMO Weather Mapping & Agronomic Weather Alerts ---

export function mapWmoWeatherCode(code: number): {
  condition: string;
  icon: 'sun' | 'partly-cloudy' | 'cloud' | 'rain' | 'storm' | 'fog';
} {
  if (code === 0) return { condition: 'Clear Sky', icon: 'sun' };
  if (code === 1 || code === 2) return { condition: 'Partly Cloudy', icon: 'partly-cloudy' };
  if (code === 3) return { condition: 'Overcast', icon: 'cloud' };
  if (code === 45 || code === 48) return { condition: 'Morning Fog / Mist', icon: 'fog' };
  if ([51, 53, 55, 56, 57].includes(code)) return { condition: 'Light Drizzle', icon: 'rain' };
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return { condition: 'Rain Showers', icon: 'rain' };
  if ([95, 96, 99].includes(code)) return { condition: 'Thunderstorm', icon: 'storm' };
  return { condition: 'Variable Clouds', icon: 'partly-cloudy' };
}

export function computeSprayWindow(
  current: WeatherCurrent,
  daily: WeatherDayForecast[]
): { suitable: boolean; summary: string } {
  const today = daily[0];
  const rainToday = today?.precipitationMm ?? current.precipitationMm;
  const rainProb = today?.precipitationProbPct ?? 0;

  if (current.conditionIcon === 'storm' || current.precipitationMm > 0.5) {
    return {
      suitable: false,
      summary: 'Unsuitable for spraying right now due to active rain or storm risk — wash-off likely.',
    };
  }
  if (current.windSpeedKmh >= 15) {
    return {
      suitable: false,
      summary: `Unsuitable for spraying (${current.windSpeedKmh} km/h wind causes spray drift). Wait for calm morning/evening winds below 15 km/h.`,
    };
  }
  if (rainToday >= 5 || rainProb >= 60) {
    return {
      suitable: false,
      summary: `Hold foliar sprays today (${rainProb}% rain chance, ${rainToday} mm expected). Wait for a 6-hour dry window.`,
    };
  }
  if (current.temperatureC >= 36) {
    return {
      suitable: false,
      summary: `Too hot for midday spraying (${current.temperatureC} °C). Spray only between 6:00–8:30 AM or after 5:00 PM.`,
    };
  }
  return {
    suitable: true,
    summary: `Suitable spraying conditions (${current.windSpeedKmh} km/h wind, ${current.temperatureC} °C, low wash-off risk). Prefer early morning or late afternoon.`,
  };
}

export function deriveWeatherAlerts(
  current: WeatherCurrent,
  daily: WeatherDayForecast[]
): WeatherAlert[] {
  const alerts: WeatherAlert[] = [];
  const next3Days = daily.slice(0, 3);
  const maxTemp3d = Math.max(current.temperatureC, ...next3Days.map((d) => d.tempMaxC));
  const minTemp3d = Math.min(current.temperatureC, ...next3Days.map((d) => d.tempMinC));
  const maxRainDay = Math.max(...next3Days.map((d) => d.precipitationMm), 0);
  const rainSum3d = next3Days.reduce((s, d) => s + d.precipitationMm, 0);
  const maxWind = Math.max(current.windSpeedKmh, ...next3Days.map((d) => d.windMaxKmh));
  const hasStorm = next3Days.some((d) => d.conditionIcon === 'storm') || current.conditionIcon === 'storm';

  if (hasStorm) {
    alerts.push({
      id: 'alert_storm',
      severity: 'critical',
      category: 'rainfall',
      title: 'Thunderstorm & Squall Watch',
      action: 'Postpone spraying and harvesting; secure nursery shade nets and clear drainage bunds.',
      metric: 'Storm forecast in 72h',
    });
  }

  if (maxTemp3d >= 38) {
    alerts.push({
      id: 'alert_heat',
      severity: maxTemp3d >= 42 ? 'critical' : 'warning',
      category: 'heat',
      title: 'Heat Stress & Irrigation Alert',
      action: 'Irrigate early morning (5:30–8:00 AM) and apply straw mulching to cool root zones.',
      metric: `Peak ${maxTemp3d.toFixed(1)} °C`,
    });
  }

  if (maxRainDay >= 30) {
    alerts.push({
      id: 'alert_rain',
      severity: maxRainDay >= 60 ? 'critical' : 'warning',
      category: 'rainfall',
      title: 'Heavy Rainfall & Waterlogging Warning',
      action: 'Delay irrigation and fertilizer top-dressing; open field drainage outlets before heavy showers arrive.',
      metric: `Up to ${maxRainDay.toFixed(1)} mm/day`,
    });
  } else if (rainSum3d < 2 && maxTemp3d >= 30) {
    alerts.push({
      id: 'alert_irrigation',
      severity: 'info',
      category: 'irrigation',
      title: 'Dry Spell Irrigation Advisory',
      action: 'Minimal rain forecast over the next 72 hours. Check topsoil moisture at 4-inch depth and schedule morning irrigation.',
      metric: `${rainSum3d.toFixed(1)} mm / 3 days`,
    });
  }

  if (maxWind >= 20) {
    alerts.push({
      id: 'alert_wind',
      severity: 'warning',
      category: 'spraying',
      title: 'High Spray-Drift Wind Advisory',
      action: 'Avoid pesticide or foliar spraying during windy hours; spray only below 15 km/h wind.',
      metric: `Gusts ${maxWind.toFixed(0)} km/h`,
    });
  } else {
    const spray = computeSprayWindow(current, daily);
    alerts.push({
      id: 'alert_spray_window',
      severity: spray.suitable ? 'info' : 'warning',
      category: 'spraying',
      title: spray.suitable ? 'Suitable Spraying Conditions' : 'Spraying Caution',
      action: spray.summary,
      metric: `${current.windSpeedKmh.toFixed(0)} km/h wind`,
    });
  }

  if (current.humidityPct >= 82 && current.temperatureC >= 18 && current.temperatureC <= 32) {
    alerts.push({
      id: 'alert_fungal',
      severity: 'warning',
      category: 'disease',
      title: 'Elevated Fungal & Blight Humidity',
      action: 'Inspect lower leaves for blight or rust spots; avoid evening overhead watering.',
      metric: `${current.humidityPct}% humidity`,
    });
  }

  if (minTemp3d <= 7) {
    alerts.push({
      id: 'alert_cold',
      severity: 'warning',
      category: 'frost',
      title: 'Cold Night / Frost Watch',
      action: 'Give light evening irrigation to protect tender Rabi seedlings and vegetable nurseries.',
      metric: `Low ${minTemp3d.toFixed(1)} °C`,
    });
  }

  if (alerts.length === 0) {
    alerts.push({
      id: 'alert_clear',
      severity: 'info',
      category: 'general',
      title: 'Favorable Field Window',
      action: 'Conditions are suitable for routine scouting, weeding, and scheduled morning irrigation.',
      metric: `${current.temperatureC.toFixed(1)} °C · ${current.windSpeedKmh.toFixed(0)} km/h wind`,
    });
  }

  return alerts;
}

export function getFallbackDemoWeather(
  locationLabel: string,
  latitude: number,
  longitude: number
): WeatherReport {
  const now = new Date();
  const current: WeatherCurrent = {
    temperatureC: 31.2,
    apparentTemperatureC: 33.4,
    humidityPct: 68,
    precipitationMm: 0.4,
    windSpeedKmh: 12.6,
    weatherCode: 2,
    condition: 'Partly Cloudy',
    conditionIcon: 'partly-cloudy',
    soilMoisture: 0.28,
    observedAt: now.toISOString(),
  };

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const pattern = [
    { max: 32.5, min: 23.2, rain: 2.4, prob: 35, wind: 14, uv: 8.2, code: 2 },
    { max: 31.0, min: 22.8, rain: 14.2, prob: 65, wind: 18, uv: 6.5, code: 61 },
    { max: 29.4, min: 22.1, rain: 34.8, prob: 80, wind: 22, uv: 5.1, code: 63 },
    { max: 31.8, min: 23.0, rain: 4.0, prob: 30, wind: 13, uv: 7.9, code: 2 },
    { max: 33.4, min: 24.1, rain: 0.0, prob: 10, wind: 11, uv: 8.8, code: 0 },
    { max: 34.1, min: 24.4, rain: 0.0, prob: 10, wind: 12, uv: 9.0, code: 1 },
    { max: 33.0, min: 23.8, rain: 3.2, prob: 25, wind: 15, uv: 8.1, code: 2 },
  ];

  const daily: WeatherDayForecast[] = pattern.map((p, idx) => {
    const d = new Date(now.getTime() + idx * 86400000);
    const mapped = mapWmoWeatherCode(p.code);
    return {
      date: d.toISOString().slice(0, 10),
      dayLabel: idx === 0 ? 'Today' : dayNames[d.getDay()],
      tempMaxC: p.max,
      tempMinC: p.min,
      precipitationMm: p.rain,
      precipitationProbPct: p.prob,
      windMaxKmh: p.wind,
      uvIndexMax: p.uv,
      weatherCode: p.code,
      condition: mapped.condition,
      conditionIcon: mapped.icon,
    };
  });

  const spray = computeSprayWindow(current, daily);

  return {
    source: 'DEMO',
    providerLabel: 'Offline Sample Weather (Open-Meteo unreachable)',
    fetchedAt: now.toISOString(),
    notice:
      'DEMO Weather Fallback: Could not reach Open-Meteo live servers right now. Figures below are marked DEMO sample data — do not rely on them as live weather.',
    locationLabel,
    latitude,
    longitude,
    timezone: 'Asia/Kolkata',
    current,
    daily,
    alerts: deriveWeatherAlerts(current, daily),
    sprayWindowSuitable: spray.suitable,
    sprayWindowSummary: spray.summary,
  };
}
