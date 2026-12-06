import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDemoAgriBotReply,
  computeDemoCropRecommendation,
  computeDemoDecisionPlan,
  computeDemoDiseaseDiagnosis,
  computeDemoYieldPrediction,
  computeSprayWindow,
  deriveWeatherAlerts,
  mapWmoWeatherCode,
  validateAdvisoryInput,
  validateCropInput,
  validateFarmInput,
  validateImageUpload,
  validateYieldInput,
} from './agronomy.ts';

test('validateFarmInput rejects empty required fields and invalid soil pH', () => {
  const res = validateFarmInput({
    name: '',
    district: 'A',
    state: '',
    areaAcres: -2,
    soilPh: 12.5,
    nitrogen: 400,
    phosphorus: 40,
    potassium: 40,
    latitude: 22.5,
    longitude: 72.9,
  });
  assert.equal(res.valid, false);
  assert.ok(res.errors.name);
  assert.ok(res.errors.areaAcres);
  assert.ok(res.errors.soilPh);
  assert.ok(res.errors.nitrogen);
});

test('validateFarmInput accepts valid Indian farm plot', () => {
  const res = validateFarmInput({
    name: 'North Canal Plot',
    district: 'Anand',
    state: 'Gujarat',
    areaAcres: 4.5,
    soilPh: 7.1,
    nitrogen: 82,
    phosphorus: 44,
    potassium: 58,
    latitude: 22.5645,
    longitude: 72.9289,
  });
  assert.equal(res.valid, true);
  assert.deepEqual(res.errors, {});
});

test('validateImageUpload enforces MIME allowlist and 5 MB limit', () => {
  assert.equal(validateImageUpload('image/jpeg', 1024 * 500).valid, true);
  assert.equal(validateImageUpload('image/png', 1024 * 1024).valid, true);
  assert.equal(validateImageUpload('image/webp', 1024 * 1024).valid, true);
  assert.equal(validateImageUpload('image/svg+xml', 1024).valid, false);
  assert.equal(validateImageUpload('application/pdf', 1024).valid, false);
  assert.equal(validateImageUpload('image/jpeg', 6 * 1024 * 1024).valid, false);
  assert.equal(validateImageUpload('image/png', 0).valid, false);
});

test('computeDemoCropRecommendation returns top 3 Kharif crops with honest RULE_BASELINE label and disclaimer', () => {
  const result = computeDemoCropRecommendation({
    nitrogen: 90,
    phosphorus: 42,
    potassium: 55,
    soilPh: 6.8,
    temperatureC: 30,
    rainfallMm: 950,
    humidityPct: 78,
    areaAcres: 3.5,
    soilType: 'Alluvial',
    irrigationType: 'Canal',
    season: 'Kharif',
    district: 'Anand',
    state: 'Gujarat',
  });
  assert.equal(result.source, 'RULE_BASELINE');
  assert.equal(result.recommendations.length, 3);
  assert.ok(result.limitationsNote && /laboratory/i.test(result.limitationsNote));
  assert.ok(result.recommendations[0].suitabilityScore >= result.recommendations[1].suitabilityScore);
  assert.ok(result.recommendations[0].expectedYieldQuintalsPerAcre > 0);
  assert.ok(result.recommendations[0].irrigationGuidance);
});

test('computeDemoYieldPrediction scales total quintals/kg linearly and separates historical harvest', () => {
  const base = {
    cropName: 'Wheat',
    areaAcres: 2,
    season: 'Rabi' as const,
    soilType: 'Alluvial' as const,
    irrigationType: 'Canal' as const,
    nitrogen: 80,
    phosphorus: 40,
    potassium: 50,
    soilPh: 7.0,
    expectedRainfallMm: 120,
    fertilizerLevel: 'Balanced' as const,
    district: 'Ludhiana',
  };
  const twoAcres = computeDemoYieldPrediction(base);
  const fourAcres = computeDemoYieldPrediction({
    ...base,
    areaAcres: 4,
    previousHarvestQuintalsPerAcre: 17.5,
  });
  assert.equal(twoAcres.source, 'RULE_BASELINE');
  assert.equal(twoAcres.predictedTotalKg, Math.round(twoAcres.predictedTotalQuintals * 100));
  assert.ok(typeof twoAcres.estimatedGrossInr === 'number' && twoAcres.estimatedGrossInr > 0);
  assert.equal(fourAcres.historicalQuintalsPerAcre, 17.5);
  assert.equal(fourAcres.historicalTotalQuintals, 70.0);
  assert.ok(fourAcres.riskIndicators.length >= 1);
  assert.ok(fourAcres.influencingFactors.length >= 1);
});

test('computeDemoDiseaseDiagnosis never returns a fake disease diagnosis when Vision AI is unavailable', () => {
  const diag = computeDemoDiseaseDiagnosis({
    imageBase64: 'AAAA',
    mimeType: 'image/jpeg',
    fileName: 'paddy_leaf.jpg',
    cropName: 'Paddy',
    symptomsNote: 'Spindle-shaped grey blast spots on leaves',
  });
  assert.equal(diag.available, false);
  assert.equal(diag.source, 'UNAVAILABLE');
  assert.deepEqual(diag.visibleSymptoms, []);
  assert.deepEqual(diag.chemicalTreatments, []);
  assert.ok(diag.followUpMonitoring.length >= 1);
});

test('deriveWeatherAlerts and computeSprayWindow identify storm, heat, rain, wind, and spraying conditions', () => {
  const current = {
    temperatureC: 41.5,
    apparentTemperatureC: 44,
    humidityPct: 45,
    precipitationMm: 0,
    windSpeedKmh: 24,
    weatherCode: 95,
    condition: 'Thunderstorm',
    conditionIcon: 'storm' as const,
    soilMoisture: 0.15,
    observedAt: new Date().toISOString(),
  };
  const daily = [
    {
      date: '2026-11-24',
      dayLabel: 'Today',
      tempMaxC: 42.5,
      tempMinC: 27,
      precipitationMm: 65,
      precipitationProbPct: 90,
      windMaxKmh: 30,
      uvIndexMax: 9,
      weatherCode: 95,
      condition: 'Thunderstorm',
      conditionIcon: 'storm' as const,
    },
  ];
  const alerts = deriveWeatherAlerts(current, daily);
  const titles = alerts.map((a) => a.title);
  assert.ok(titles.some((t) => t.includes('Thunderstorm')));
  assert.ok(titles.some((t) => t.includes('Heat Stress')));
  assert.ok(titles.some((t) => t.includes('Heavy Rainfall')));
  assert.ok(titles.some((t) => t.includes('Spray-Drift Wind')));

  const spray = computeSprayWindow(current, daily);
  assert.equal(spray.suitable, false);
});

test('computeDemoDecisionPlan & AgriBot support English, Hindi, and Gujarati with reasoning', () => {
  const plan = computeDemoDecisionPlan({
    farm: {
      name: 'East Plot',
      district: 'Anand',
      state: 'Gujarat',
      areaAcres: 3,
      soilType: 'Black Cotton',
      irrigationType: 'Drip Irrigation',
      season: 'Kharif',
      currentCrop: 'Bt Cotton',
      nitrogen: 50,
      phosphorus: 35,
      potassium: 45,
      soilPh: 7.4,
    },
    weatherSummary: 'Partly cloudy 32C, light rain possible',
    weatherSource: 'LIVE_OPEN_METEO',
    recentDiseaseNote: 'None',
    farmerGoal: 'Improve cotton boll retention',
  });
  assert.equal(plan.source, 'RULE_BASELINE');
  assert.equal(plan.actionBlocks.length, 4);
  assert.ok(plan.actionBlocks[0].reasoning.length > 5);
  assert.ok(plan.actionBlocks.every((b) => Boolean(b.evidenceTag)));
  assert.equal(plan.sevenDaySchedule.length, 7);

  const chatEn = computeDemoAgriBotReply({
    message: 'How should I split Urea fertilizer?',
    language: 'English',
    history: [],
  });
  assert.equal(chatEn.source, 'RULE_BASELINE');
  assert.match(chatEn.reply, /Urea|Nitrogen/i);

  const chatHi = computeDemoAgriBotReply({
    message: 'यूरिया खाद कब डालें?',
    language: 'Hindi',
    history: [],
  });
  assert.match(chatHi.reply, /यूरिया/);

  const chatGu = computeDemoAgriBotReply({
    message: 'યુરિયા ખાતર ક્યારે આપવું?',
    language: 'Gujarati',
    history: [],
  });
  assert.match(chatGu.reply, /યુરિયા/);
});

test('validators for crop, yield, advisory, and WMO codes behave reliably', () => {
  assert.equal(
    validateCropInput({
      nitrogen: 80,
      phosphorus: 40,
      potassium: 40,
      soilPh: 6.5,
      temperatureC: 28,
      rainfallMm: 600,
      humidityPct: 70,
      areaAcres: 2,
    }).valid,
    true
  );
  assert.equal(
    validateYieldInput({
      cropName: 'Wheat',
      areaAcres: 3,
      soilPh: 7.1,
      expectedRainfallMm: 100,
    }).valid,
    true
  );
  assert.equal(
    validateAdvisoryInput({
      title: 'Rain Alert',
      region: 'Gujarat',
      message: 'Clear bunds before Friday showers.',
    }).valid,
    true
  );
  assert.equal(mapWmoWeatherCode(0).icon, 'sun');
  assert.equal(mapWmoWeatherCode(95).icon, 'storm');
});
