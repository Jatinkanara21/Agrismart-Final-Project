import React, { useState } from 'react';
import { Calendar, Check, Compass, Info, ShieldAlert } from 'lucide-react';
import { useAgri } from '../../context/AgriContext';
import { apiClient } from '../../lib/apiClient';
import { EmptyState, ErrorAlert, SkeletonRows, SourceBanner } from '../SourceNotice';
import type { DecisionPlanResponse } from '../../types/agrismart';

export function DecisionEngineModule() {
  const { activeFarm, weather, analyses, farmActivities, saveAnalysis, setActiveTab, textModelChoice } =
    useAgri();

  const latestDisease =
    analyses.find((a) => a.moduleType === 'disease' && a.farmId === activeFarm?.id) ||
    analyses.find((a) => a.moduleType === 'disease');
  const latestYield =
    analyses.find((a) => a.moduleType === 'yield' && a.farmId === activeFarm?.id) ||
    analyses.find((a) => a.moduleType === 'yield');
  const recentActs = farmActivities.filter((a) => a.farmId === activeFarm?.id).slice(0, 3);

  const [farmerGoal, setFarmerGoal] = useState(
    'Protect crop health, optimize irrigation water, and maximize quintals per acre'
  );
  const [recentDiseaseNote, setRecentDiseaseNote] = useState(
    latestDisease ? `${latestDisease.title}: ${latestDisease.summary.slice(0, 140)}` : 'None reported'
  );
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [plan, setPlan] = useState<DecisionPlanResponse | null>(null);
  const [savedFlag, setSavedFlag] = useState(false);

  if (!activeFarm) {
    return (
      <EmptyState
        title="Add a farm plot first"
        description="The AI Decision Engine combines your farm soil profile, live weather, yield estimates, disease scans, and activity logs. Register a plot to generate your 7-day plan."
        actionLabel="Register Farm Plot"
        onAction={() => setActiveTab('farms')}
      />
    );
  }

  const weatherSummaryText = weather
    ? `${weather.current.temperatureC}°C, ${weather.current.condition}, ${weather.current.humidityPct}% humidity, wind ${weather.current.windSpeedKmh} km/h. Top alert: ${weather.alerts[0]?.title || 'Clear'}`
    : 'Live weather unavailable; apply cautious seasonal checks.';

  const yieldNoteText = latestYield ? `${latestYield.title} (${latestYield.summary.slice(0, 100)})` : undefined;
  const activitiesNoteText = recentActs.length
    ? recentActs.map((a) => `${a.date} ${a.activityType}: ${a.summary}`).join('; ')
    : undefined;

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);
    setSavedFlag(false);
    setLoading(true);

    try {
      const response = await apiClient.generateDecisionPlan({
        farm: {
          name: activeFarm.name,
          district: activeFarm.district,
          state: activeFarm.state,
          areaAcres: activeFarm.areaAcres,
          soilType: activeFarm.soilType,
          irrigationType: activeFarm.irrigationType,
          season: activeFarm.season,
          currentCrop: activeFarm.currentCrop,
          nitrogen: activeFarm.nitrogen,
          phosphorus: activeFarm.phosphorus,
          potassium: activeFarm.potassium,
          soilPh: activeFarm.soilPh,
        },
        weatherSummary: weatherSummaryText,
        weatherSource: weather?.source || 'UNAVAILABLE',
        recentDiseaseNote,
        recentYieldNote: yieldNoteText,
        recentActivitiesNote: activitiesNoteText,
        farmerGoal,
        modelOverride: textModelChoice,
      });
      setPlan(response);
      await saveAnalysis({
        farmId: activeFarm.id,
        farmName: activeFarm.name,
        moduleType: 'decision',
        source: response.source,
        model: response.model,
        title: response.planTitle,
        summary: response.executiveSummary,
        severity: response.riskLevel,
        highlights: response.actionBlocks.map((b) => `${b.area}: ${b.headline}`).slice(0, 4),
      });
      setSavedFlag(true);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Decision Engine failed to build plan.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#17211A]">
          AI Agricultural Decision Engine
        </h2>
        <p className="text-sm text-[#526157] mt-1">
          Synthesizes verified plot records, live Open-Meteo weather, yield estimates, disease
          scans, and activity logs—separating verified inputs from AI/rule recommendations.
        </p>
      </div>

      <form
        onSubmit={handleGenerate}
        className="bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-4 shadow-xs"
      >
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 pb-4 border-b border-[#E9EFE6] text-xs">
          <div>
            <span className="text-[#166534] font-semibold">Verified Plot Data</span>
            <p className="text-sm font-bold text-[#17211A] mt-0.5">
              {activeFarm.name} ({activeFarm.areaAcres} ac)
            </p>
            <p className="text-[#526157]">
              {activeFarm.soilType} · pH {activeFarm.soilPh} · {activeFarm.season}
            </p>
          </div>
          <div>
            <span className="text-[#166534] font-semibold">
              Weather ({weather?.source === 'LIVE_OPEN_METEO' ? 'Live Open-Meteo' : 'Unavailable'})
            </span>
            <p className="text-xs font-medium text-[#17211A] mt-0.5 leading-relaxed">
              {weatherSummaryText}
            </p>
          </div>
          <div>
            <span className="text-[#166534] font-semibold">Soil NPK &amp; Irrigation</span>
            <p className="font-mono tabular-nums text-sm font-semibold text-[#17211A] mt-0.5">
              N {activeFarm.nitrogen} · P {activeFarm.phosphorus} · K {activeFarm.potassium}
            </p>
            <p className="text-[#526157]">{activeFarm.irrigationType}</p>
          </div>
          <div>
            <span className="text-[#526157] font-semibold">Yield Estimate &amp; Logs</span>
            <p className="text-xs font-medium text-[#17211A] mt-0.5 truncate">
              {latestYield ? latestYield.title : 'No yield estimate yet'}
            </p>
            <p className="text-[#526157] truncate">
              {recentActs.length ? `${recentActs.length} recent activity logs` : 'No activity logs yet'}
            </p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="dec-goal" className="block text-xs font-semibold text-[#17211A] mb-1">
              Your Main Goal This Week
            </label>
            <input
              id="dec-goal"
              type="text"
              value={farmerGoal}
              onChange={(e) => setFarmerGoal(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] text-sm focus:outline-none focus:border-[#166534]"
            />
          </div>
          <div>
            <label htmlFor="dec-disease" className="block text-xs font-semibold text-[#17211A] mb-1">
              Recent Pest or Disease Notes
            </label>
            <input
              id="dec-disease"
              type="text"
              value={recentDiseaseNote}
              onChange={(e) => setRecentDiseaseNote(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] text-sm focus:outline-none focus:border-[#166534]"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="min-h-[48px] px-6 py-3 rounded-xl bg-[#166534] text-white text-sm font-semibold hover:bg-[#14532D] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
        >
          <Compass className="w-4 h-4" aria-hidden="true" />
          {loading ? 'Synthesizing 7-day field plan...' : 'Generate 7-Day Decision Plan'}
        </button>
      </form>

      {apiError && <ErrorAlert message={apiError} />}
      {loading && <SkeletonRows count={3} />}

      {!loading && plan && (
        <div className="space-y-5">
          <SourceBanner
            source={plan.source}
            modelOrProvider={plan.model}
            notice={plan.notice}
          />

          <section className="bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[#6B4E37] flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                  Overall Field Risk: <span className="uppercase">{plan.riskLevel}</span>
                </p>
                <h3 className="font-display text-xl font-bold text-[#17211A] mt-0.5">
                  {plan.planTitle}
                </h3>
              </div>
              {savedFlag && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#166534]">
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  Saved to history
                </span>
              )}
            </div>
            <p className="text-sm text-[#17211A] leading-relaxed">{plan.executiveSummary}</p>

            {plan.riskIndicators?.length > 0 && (
              <div className="rounded-2xl bg-[#F8FAF7] border border-[#D7E2D2] p-3.5 space-y-1.5">
                <p className="text-xs font-bold text-[#17211A]">Risk Indicators</p>
                <ul className="space-y-1 text-xs text-[#526157] list-disc pl-4">
                  {plan.riskIndicators.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            )}

            {plan.uncertaintyNote && (
              <div className="rounded-xl bg-amber-50 border border-[#F59E0B]/40 p-3 text-xs text-[#92400E] flex items-start gap-2">
                <Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{plan.uncertaintyNote}</span>
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4 pt-2">
              {plan.actionBlocks.map((block) => (
                <article
                  key={block.area}
                  className="rounded-2xl border border-[#D7E2D2] bg-[#F8FAF7] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#14532D]">{block.area}</span>
                    <div className="flex items-center gap-2">
                      {block.evidenceTag && (
                        <span className="px-2 py-0.5 rounded-full bg-white border border-[#D7E2D2] text-[10px] font-medium text-[#526157]">
                          {block.evidenceTag}
                        </span>
                      )}
                      <span
                        className={`font-semibold ${
                          block.priority === 'Immediate'
                            ? 'text-[#DC2626]'
                            : block.priority === 'This Week'
                              ? 'text-[#B45309]'
                              : 'text-[#526157]'
                        }`}
                      >
                        {block.priority}
                      </span>
                    </div>
                  </div>
                  <h4 className="text-sm font-bold text-[#17211A]">{block.headline}</h4>
                  {block.reasoning && (
                    <p className="text-[11px] text-[#14532D] bg-[#DCFCE7]/70 rounded-lg px-2.5 py-1.5">
                      <strong>Why:</strong> {block.reasoning}
                    </p>
                  )}
                  <ul className="space-y-1 text-xs text-[#526157] leading-relaxed list-disc pl-4">
                    {block.steps.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </section>

          <section className="bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-3 shadow-xs">
            <h3 className="font-display text-lg font-bold text-[#17211A] flex items-center gap-2">
              <Calendar className="w-5 h-5 text-[#166534]" aria-hidden="true" />
              7-Day Field Schedule
            </h3>
            <div className="divide-y divide-[#E9EFE6]">
              {plan.sevenDaySchedule.map((item) => (
                <div
                  key={item.day}
                  className="py-3 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 text-sm"
                >
                  <span className="font-mono tabular-nums text-xs font-semibold text-[#166534] sm:w-32 shrink-0">
                    {item.day}
                  </span>
                  <span className="text-[#17211A]">{item.task}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
