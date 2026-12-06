import React, { useEffect, useState } from 'react';
import { BarChart3, Check, Info, TrendingUp } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAgri } from '../../context/AgriContext';
import { apiClient } from '../../lib/apiClient';
import { acresToHectares } from '../../data/indianLocations';
import { validateYieldInput } from '../../utils/agronomy';
import { ErrorAlert, SkeletonRows, SourceBanner } from '../SourceNotice';
import type {
  CroppingSeason,
  IrrigationType,
  SoilType,
  YieldPredictionResponse,
} from '../../types/agrismart';

const CROP_OPTIONS = [
  'Basmati Paddy (Rice)',
  'Wheat (HD-2967 / GW-496)',
  'Bt Cotton',
  'Groundnut',
  'Indian Mustard',
  'Chickpea (Desi Chana)',
  'Hybrid Maize',
  'Green Gram (Moong Dal)',
  'Pearl Millet (Bajra)',
  'Tomato (Hybrid)',
];

const SOIL_TYPES: SoilType[] = [
  'Alluvial',
  'Black Cotton',
  'Red Loam',
  'Sandy Loam',
  'Clay Loam',
  'Laterite',
];

const IRRIGATION_TYPES: IrrigationType[] = [
  'Canal',
  'Borewell / Tubewell',
  'Drip Irrigation',
  'Sprinkler',
  'Rainfed Only',
];

export function YieldPredictionModule() {
  const { activeFarm, weather, saveAnalysis, textModelChoice } = useAgri();

  const [cropName, setCropName] = useState(activeFarm?.currentCrop || 'Basmati Paddy (Rice)');
  const [areaAcres, setAreaAcres] = useState(String(activeFarm?.areaAcres || 4.5));
  const [season, setSeason] = useState<CroppingSeason>(activeFarm?.season || 'Kharif');
  const [soilType, setSoilType] = useState<SoilType>(activeFarm?.soilType || 'Alluvial');
  const [irrigationType, setIrrigationType] = useState<IrrigationType>(
    activeFarm?.irrigationType || 'Canal'
  );
  const [nitrogen, setNitrogen] = useState(String(activeFarm?.nitrogen || 82));
  const [phosphorus, setPhosphorus] = useState(String(activeFarm?.phosphorus || 44));
  const [potassium, setPotassium] = useState(String(activeFarm?.potassium || 56));
  const [soilPh, setSoilPh] = useState(String(activeFarm?.soilPh || 7.1));
  const [expectedRainfallMm, setExpectedRainfallMm] = useState('780');
  const [temperatureC, setTemperatureC] = useState(
    weather ? String(Math.round(weather.current.temperatureC)) : '29'
  );
  const [fertilizerLevel, setFertilizerLevel] = useState<'Low' | 'Balanced' | 'Intensive'>(
    'Balanced'
  );
  const [district, setDistrict] = useState(activeFarm?.district || 'Anand');
  const [prevHarvestQpa, setPrevHarvestQpa] = useState('');
  const [prevHarvestNotes, setPrevHarvestNotes] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [result, setResult] = useState<YieldPredictionResponse | null>(null);
  const [savedFlag, setSavedFlag] = useState(false);

  useEffect(() => {
    if (!activeFarm) return;
    if (activeFarm.currentCrop) setCropName(activeFarm.currentCrop);
    setAreaAcres(String(activeFarm.areaAcres));
    setSeason(activeFarm.season);
    setSoilType(activeFarm.soilType);
    setIrrigationType(activeFarm.irrigationType);
    setNitrogen(String(activeFarm.nitrogen));
    setPhosphorus(String(activeFarm.phosphorus));
    setPotassium(String(activeFarm.potassium));
    setSoilPh(String(activeFarm.soilPh));
    setDistrict(activeFarm.district);
    const latestHarvest = activeFarm.previousHarvests?.[0];
    if (latestHarvest) {
      setPrevHarvestQpa(String(latestHarvest.actualQuintalsPerAcre));
      setPrevHarvestNotes(`${latestHarvest.cropName} (${latestHarvest.season} ${latestHarvest.year})`);
    }
  }, [activeFarm?.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);
    setSavedFlag(false);

    const prevNum = prevHarvestQpa.trim() ? Number(prevHarvestQpa) : undefined;
    const payload = {
      cropName,
      areaAcres: Number(areaAcres),
      season,
      soilType,
      irrigationType,
      nitrogen: Number(nitrogen),
      phosphorus: Number(phosphorus),
      potassium: Number(potassium),
      soilPh: Number(soilPh),
      expectedRainfallMm: Number(expectedRainfallMm),
      temperatureC: Number(temperatureC) || 29,
      fertilizerLevel,
      district: district.trim() || 'Anand',
      previousHarvestQuintalsPerAcre:
        prevNum !== undefined && Number.isFinite(prevNum) && prevNum > 0 ? prevNum : undefined,
      previousHarvestNotes: prevHarvestNotes.trim() || undefined,
      modelOverride: textModelChoice,
    };

    const check = validateYieldInput(payload);
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }
    setErrors({});
    setLoading(true);

    try {
      const response = await apiClient.predictYield(payload);
      setResult(response);
      if (activeFarm) {
        await saveAnalysis({
          farmId: activeFarm.id,
          farmName: activeFarm.name,
          moduleType: 'yield',
          source: response.source,
          model: response.model,
          title: `Yield Forecast: ${response.cropName} (${response.predictedTotalQuintals} qtl)`,
          summary: response.summary,
          severity:
            response.outlook === 'At Risk'
              ? 'high'
              : response.outlook === 'Moderate'
                ? 'moderate'
                : 'normal',
          highlights: [
            `${response.predictedQuintalsPerAcre} qtl/acre (${response.predictedKgPerAcre} kg/ac)`,
            `Total: ${response.predictedTotalQuintals} qtl (${response.predictedTotalTonnes} t)`,
            `Outlook: ${response.outlook}`,
          ],
        });
        setSavedFlag(true);
      }
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Unable to estimate crop yield.');
    } finally {
      setLoading(false);
    }
  };

  const acresNum = Number(areaAcres);
  const hectares = Number.isFinite(acresNum) && acresNum > 0 ? acresToHectares(acresNum) : 0;

  const yieldChartData = result
    ? [
        ...(result.historicalQuintalsPerAcre
          ? [{ label: 'Past Actual', qtlPerAcre: result.historicalQuintalsPerAcre }]
          : []),
        {
          label: 'Conservative Est.',
          qtlPerAcre: Number((result.lowRangeQuintals / Math.max(0.1, result.areaAcres)).toFixed(1)),
        },
        { label: 'Expected Est.', qtlPerAcre: result.predictedQuintalsPerAcre },
        {
          label: 'Best Case Est.',
          qtlPerAcre: Number((result.highRangeQuintals / Math.max(0.1, result.areaAcres)).toFixed(1)),
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#17211A]">Crop Yield Prediction</h2>
        <p className="text-sm text-[#526157] mt-1">
          Estimate future production in quintals/acre, kilograms, and approximate INR value,
          clearly separated from your actual historical harvests.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="lg:col-span-5 bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-4 shadow-xs"
        >
          <div>
            <label htmlFor="yield-crop" className="block text-xs font-semibold text-[#17211A] mb-1">
              Crop Type
            </label>
            <select
              id="yield-crop"
              value={cropName}
              onChange={(e) => setCropName(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] bg-[#F8FAF7] text-sm focus:outline-none focus:border-[#166534]"
            >
              {CROP_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {errors.cropName && <p className="text-xs text-[#DC2626] mt-1">{errors.cropName}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="yield-acres" className="block text-xs font-semibold text-[#17211A] mb-1">
                Farm Area (acres){hectares > 0 ? ` · ${hectares} ha` : ''}
              </label>
              <input
                id="yield-acres"
                type="number"
                step="0.1"
                value={areaAcres}
                onChange={(e) => setAreaAcres(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] bg-white font-mono tabular-nums text-sm focus:outline-none focus:border-[#166534]"
              />
              {errors.areaAcres && <p className="text-xs text-[#DC2626] mt-1">{errors.areaAcres}</p>}
            </div>
            <div>
              <label htmlFor="yield-season" className="block text-xs font-semibold text-[#17211A] mb-1">
                Season
              </label>
              <select
                id="yield-season"
                value={season}
                onChange={(e) => setSeason(e.target.value as CroppingSeason)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] bg-[#F8FAF7] text-sm focus:outline-none focus:border-[#166534]"
              >
                <option value="Kharif">Kharif</option>
                <option value="Rabi">Rabi</option>
                <option value="Zaid">Zaid</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="yield-soil" className="block text-xs font-semibold text-[#17211A] mb-1">
                Soil Type
              </label>
              <select
                id="yield-soil"
                value={soilType}
                onChange={(e) => setSoilType(e.target.value as SoilType)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] bg-[#F8FAF7] text-sm focus:outline-none focus:border-[#166534]"
              >
                {SOIL_TYPES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="yield-irrigation" className="block text-xs font-semibold text-[#17211A] mb-1">
                Irrigation
              </label>
              <select
                id="yield-irrigation"
                value={irrigationType}
                onChange={(e) => setIrrigationType(e.target.value as IrrigationType)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] bg-[#F8FAF7] text-sm focus:outline-none focus:border-[#166534]"
              >
                {IRRIGATION_TYPES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="yield-fert" className="block text-xs font-semibold text-[#17211A] mb-1">
                Fertilizer
              </label>
              <select
                id="yield-fert"
                value={fertilizerLevel}
                onChange={(e) =>
                  setFertilizerLevel(e.target.value as 'Low' | 'Balanced' | 'Intensive')
                }
                className="w-full min-h-[44px] px-2.5 rounded-xl border border-[#D7E2D2] bg-[#F8FAF7] text-xs focus:outline-none focus:border-[#166534]"
              >
                <option value="Low">Low / Organic</option>
                <option value="Balanced">Balanced NPK</option>
                <option value="Intensive">Intensive</option>
              </select>
            </div>
            <div>
              <label htmlFor="yield-rain" className="block text-xs font-semibold text-[#17211A] mb-1">
                Rain (mm)
              </label>
              <input
                id="yield-rain"
                type="number"
                value={expectedRainfallMm}
                onChange={(e) => setExpectedRainfallMm(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] bg-white font-mono tabular-nums text-sm focus:outline-none focus:border-[#166534]"
              />
              {errors.expectedRainfallMm && (
                <p className="text-[11px] text-[#DC2626] mt-1">{errors.expectedRainfallMm}</p>
              )}
            </div>
            <div>
              <label htmlFor="yield-temp" className="block text-xs font-semibold text-[#17211A] mb-1">
                Temp (°C)
              </label>
              <input
                id="yield-temp"
                type="number"
                value={temperatureC}
                onChange={(e) => setTemperatureC(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] bg-white font-mono tabular-nums text-sm focus:outline-none focus:border-[#166534]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="yield-ph" className="block text-xs font-semibold text-[#17211A] mb-1">
                Soil pH
              </label>
              <input
                id="yield-ph"
                type="number"
                step="0.1"
                value={soilPh}
                onChange={(e) => setSoilPh(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] bg-white font-mono tabular-nums text-sm focus:outline-none focus:border-[#166534]"
              />
              {errors.soilPh && <p className="text-[11px] text-[#DC2626] mt-1">{errors.soilPh}</p>}
            </div>
            <div>
              <label htmlFor="yield-district" className="block text-xs font-semibold text-[#17211A] mb-1">
                District
              </label>
              <input
                id="yield-district"
                type="text"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] bg-white text-sm focus:outline-none focus:border-[#166534]"
              />
            </div>
          </div>

          <div className="rounded-2xl bg-[#F8FAF7] border border-[#D7E2D2] p-3.5 space-y-2.5">
            <p className="text-xs font-bold text-[#14532D]">
              Previous Actual Harvest Record (Optional)
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="yield-prev-qpa" className="block text-[11px] text-[#526157] mb-1">
                  Past Yield (qtl/acre)
                </label>
                <input
                  id="yield-prev-qpa"
                  type="number"
                  step="0.1"
                  placeholder="e.g. 16.5"
                  value={prevHarvestQpa}
                  onChange={(e) => setPrevHarvestQpa(e.target.value)}
                  className="w-full min-h-[38px] px-2.5 rounded-lg border border-[#D7E2D2] bg-white font-mono tabular-nums text-xs"
                />
              </div>
              <div>
                <label htmlFor="yield-prev-note" className="block text-[11px] text-[#526157] mb-1">
                  Season / Notes
                </label>
                <input
                  id="yield-prev-note"
                  type="text"
                  placeholder="e.g. Kharif 2025"
                  value={prevHarvestNotes}
                  onChange={(e) => setPrevHarvestNotes(e.target.value)}
                  className="w-full min-h-[38px] px-2.5 rounded-lg border border-[#D7E2D2] bg-white text-xs"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#166534] text-white text-sm font-semibold hover:bg-[#14532D] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <BarChart3 className="w-4 h-4" aria-hidden="true" />
            {loading ? 'Calculating harvest forecast...' : 'Predict Future Yield'}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-4">
          {apiError && <ErrorAlert message={apiError} />}
          {loading && <SkeletonRows count={3} />}

          {!loading && !result && (
            <div className="bg-white border border-[#D7E2D2] rounded-3xl p-8 text-center space-y-2.5 shadow-xs">
              <TrendingUp className="w-8 h-8 text-[#166534] mx-auto" aria-hidden="true" />
              <h3 className="font-display text-lg font-bold text-[#17211A]">
                Estimate future harvest output
              </h3>
              <p className="text-sm text-[#526157] max-w-md mx-auto leading-relaxed">
                Enter your crop, acreage, and optional past harvest records to compare actual
                history with estimated future production in quintals, kg, and INR.
              </p>
            </div>
          )}

          {!loading && result && (
            <div className="space-y-4">
              <SourceBanner
                source={result.source}
                modelOrProvider={result.model}
                notice={result.notice}
              />

              <section className="bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-5 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs text-[#526157]">
                      Estimated Future Production · {result.cropName} · Outlook:{' '}
                      <strong
                        className={
                          result.outlook === 'Favorable'
                            ? 'text-[#166534]'
                            : result.outlook === 'At Risk'
                              ? 'text-[#DC2626]'
                              : 'text-[#B45309]'
                        }
                      >
                        {result.outlook}
                      </strong>
                    </p>
                    <h3 className="font-display text-2xl font-bold text-[#17211A] mt-0.5 font-mono tabular-nums">
                      {result.predictedTotalQuintals} Quintals ({result.predictedTotalKg.toLocaleString('en-IN')} kg)
                    </h3>
                    {result.estimatedGrossInr && (
                      <p className="text-xs font-semibold text-[#14532D] mt-0.5 font-mono">
                        Approx. Gross Value Estimate: ~₹{result.estimatedGrossInr.toLocaleString('en-IN')} (indicative mandi baseline, not guaranteed)
                      </p>
                    )}
                  </div>
                  {savedFlag && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#166534]">
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      Saved to history
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-4 py-3.5 border-y border-[#E9EFE6]">
                  <div>
                    <p className="text-xs text-[#526157]">Estimated / Acre</p>
                    <p className="font-mono tabular-nums text-lg font-semibold text-[#166534] mt-0.5">
                      {result.predictedQuintalsPerAcre} qtl
                    </p>
                    <p className="font-mono text-[11px] text-[#526157]">
                      {result.predictedKgPerAcre.toLocaleString('en-IN')} kg/acre
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#526157]">Total Tonnes</p>
                    <p className="font-mono tabular-nums text-lg font-semibold text-[#17211A] mt-0.5">
                      {result.predictedTotalTonnes} t
                    </p>
                    <p className="font-mono text-[11px] text-[#526157]">
                      {result.areaAcres} acres
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#526157]">Expected Band</p>
                    <p className="font-mono tabular-nums text-sm font-semibold text-[#17211A] mt-1">
                      {result.lowRangeQuintals}–{result.highRangeQuintals} qtl
                    </p>
                  </div>
                </div>

                {/* Recharts Yield Comparison Chart */}
                <div className="rounded-2xl bg-[#F8FAF7] border border-[#D7E2D2] p-4 space-y-2">
                  <p className="text-xs font-bold text-[#17211A]">
                    Yield Comparison (Quintals / Acre)
                  </p>
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={yieldChartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E9EFE6" />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#526157' }} />
                        <YAxis tick={{ fontSize: 11, fill: '#526157' }} />
                        <Tooltip
                          contentStyle={{
                            borderRadius: 12,
                            border: '1px solid #D7E2D2',
                            fontSize: 12,
                          }}
                        />
                        <Bar dataKey="qtlPerAcre" name="qtl/acre" fill="#166534" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <p className="text-sm text-[#17211A] leading-relaxed">{result.summary}</p>

                <div className="rounded-xl bg-amber-50 border border-[#F59E0B]/40 p-3 text-xs text-[#92400E] flex items-start gap-2">
                  <Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{result.uncertaintyNote}</span>
                </div>

                <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-[#E9EFE6]">
                  <div className="space-y-1.5">
                    <h4 className="text-xs font-bold text-[#14532D]">Key Influencing Factors</h4>
                    <ul className="space-y-1 text-xs text-[#526157] leading-relaxed list-disc pl-4">
                      {result.influencingFactors.map((f, i) => (
                        <li key={i}>{f}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="space-y-1.5">
                    <h4 className="text-xs font-bold text-[#DC2626]">Risk Indicators</h4>
                    <ul className="space-y-1 text-xs text-[#526157] leading-relaxed list-disc pl-4">
                      {(result.riskIndicators.length ? result.riskIndicators : result.limitingFactors).map(
                        (r, i) => (
                          <li key={i}>{r}</li>
                        )
                      )}
                    </ul>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#E9EFE6] space-y-1.5">
                  <h4 className="text-xs font-bold text-[#14532D]">Suggestions for Productivity</h4>
                  <ul className="space-y-1 text-xs text-[#17211A] leading-relaxed list-disc pl-4">
                    {result.improvementActions.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
