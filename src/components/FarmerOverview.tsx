import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CalendarDays,
  CloudSun,
  Compass,
  Droplets,
  Leaf,
  Megaphone,
  MessageSquare,
  Sprout,
  Tractor,
  Trash2,
  Wind,
} from 'lucide-react';
import { useAgri } from '../context/AgriContext';
import { acresToHectares } from '../data/indianLocations';
import { EmptyState, ErrorAlert, SkeletonRows } from './SourceNotice';
import type { FarmerNavTab, ModuleType } from '../types/agrismart';

export function FarmerOverview() {
  const {
    user,
    t,
    activeFarm,
    farms,
    analyses,
    farmActivities,
    advisories,
    weather,
    weatherLoading,
    weatherError,
    refreshWeather,
    setActiveTab,
    deleteAnalysis,
    dataLoading,
  } = useAgri();

  const [historyFilter, setHistoryFilter] = useState<'all' | ModuleType>('all');

  const filteredAnalyses =
    historyFilter === 'all'
      ? analyses
      : analyses.filter((a) => a.moduleType === historyFilter);

  const cropPlans = analyses.filter((a) => a.moduleType === 'crop');
  const diseaseScans = analyses.filter((a) => a.moduleType === 'disease');
  const yieldForecasts = analyses.filter((a) => a.moduleType === 'yield');
  const aiRecommendations = analyses.filter((a) => a.moduleType === 'decision' || a.moduleType === 'crop');

  const activeAlerts = weather?.alerts || [];
  const totalAcres = farms.reduce((sum, f) => sum + Number(f.areaAcres || 0), 0);
  const totalHectares = acresToHectares(totalAcres);

  const MODULE_LAUNCHERS: {
    tab: FarmerNavTab;
    title: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      tab: 'crop',
      title: t.nav.crop,
      desc: 'Best Kharif, Rabi & Zaid crops from your soil NPK, pH, and district.',
      icon: Sprout,
    },
    {
      tab: 'disease',
      title: t.nav.disease,
      desc: 'Upload or capture a leaf photo for Llama 3.2 Vision disease inspection.',
      icon: Leaf,
    },
    {
      tab: 'yield',
      title: t.nav.yield,
      desc: 'Compare past harvests and forecast quintals/acre and total kg/tonnes.',
      icon: BarChart3,
    },
    {
      tab: 'weather',
      title: t.nav.weather,
      desc: 'Live 7-day Open-Meteo rain, heat, wind, and spraying-window alerts.',
      icon: CloudSun,
    },
    {
      tab: 'agribot',
      title: t.nav.agribot,
      desc: 'Ask farming questions in English, Hindi, or Gujarati with plot context.',
      icon: MessageSquare,
    },
    {
      tab: 'decision',
      title: t.nav.decision,
      desc: 'Unified 7-day irrigation, soil, pest, and harvest plan with reasoning.',
      icon: Compass,
    },
  ];

  const maxDailyRain = weather ? Math.max(10, ...weather.daily.map((d) => d.precipitationMm)) : 10;

  return (
    <div className="space-y-6">
      {/* Greeting & Active Farm Summary Hero */}
      <section className="bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#526157]">
              {user?.district}, {user?.state} · {user?.preferredLanguage || 'English'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#17211A]">
              {t.greeting}, {user?.displayName.split(' ')[0]}
            </h2>
            <p className="text-sm text-[#526157]">{t.subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setActiveTab('decision')}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#166534] text-white text-sm font-semibold hover:bg-[#14532D] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Compass className="w-4 h-4" aria-hidden="true" />
              {t.buildPlanCta}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('farms')}
              className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#D7E2D2] bg-[#F5F8F3] text-[#17211A] text-sm font-semibold hover:border-[#166534] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Tractor className="w-4 h-4" aria-hidden="true" />
              {t.manageFarmsCta} ({farms.length})
            </button>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-[#D7E2D2]">
          <div>
            <p className="text-xs text-[#526157]">{t.kpis.activePlot}</p>
            <p className="text-base font-bold text-[#17211A] mt-0.5 truncate">
              {activeFarm ? activeFarm.name : 'No plot yet'}
            </p>
            <p className="text-xs text-[#526157] mt-0.5 truncate">
              {activeFarm ? `${activeFarm.season} · ${activeFarm.currentCrop || 'Unplanted'}` : 'Add a plot'}
            </p>
          </div>

          <div>
            <p className="text-xs text-[#526157]">{t.kpis.totalArea}</p>
            <p className="font-mono tabular-nums text-xl font-semibold text-[#17211A] mt-0.5">
              {totalAcres.toFixed(1)} ac
            </p>
            <p className="text-xs text-[#526157] mt-0.5 font-mono tabular-nums">
              {totalHectares} {t.common.hectares} · {farms.length} {farms.length === 1 ? 'plot' : 'plots'}
            </p>
          </div>

          <div>
            <p className="text-xs text-[#526157]">{t.kpis.soilNpk}</p>
            <p className="font-mono tabular-nums text-xl font-semibold text-[#17211A] mt-0.5 whitespace-nowrap">
              {activeFarm
                ? `${activeFarm.nitrogen}-${activeFarm.phosphorus}-${activeFarm.potassium}`
                : '—'}
            </p>
            <p className="text-xs text-[#526157] mt-0.5 truncate">
              {activeFarm ? `pH ${activeFarm.soilPh} · ${activeFarm.soilType}` : 'Add soil values'}
            </p>
          </div>

          <div>
            <p className="text-xs text-[#526157]">
              {t.kpis.weather} ({weather?.source === 'LIVE_OPEN_METEO' ? 'Open-Meteo' : 'Status'})
            </p>
            <p className="font-mono tabular-nums text-xl font-semibold text-[#17211A] mt-0.5 whitespace-nowrap">
              {weatherLoading ? '...' : weather ? `${weather.current.temperatureC} °C` : 'Unavailable'}
            </p>
            <p className="text-xs text-[#526157] mt-0.5 truncate">
              {weather
                ? `${weather.current.condition} · ${weather.current.humidityPct}% RH`
                : weatherError || 'Checking Open-Meteo...'}
            </p>
          </div>
        </div>
      </section>

      {/* Summary Counts Row: Active Crop Plans, Disease History, Yield Summaries, Activities */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => setActiveTab('crop')}
          className="bg-white border border-[#D7E2D2] hover:border-[#166534] rounded-2xl p-4 text-left transition-colors"
        >
          <p className="text-xs text-[#526157]">Crop Plans</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#14532D] mt-1">
            {cropPlans.length}
          </p>
          <p className="text-[11px] text-[#526157] mt-1 truncate">
            {cropPlans[0]?.title || 'Run Crop Advisor'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('disease')}
          className="bg-white border border-[#D7E2D2] hover:border-[#166534] rounded-2xl p-4 text-left transition-colors"
        >
          <p className="text-xs text-[#526157]">Disease Scan History</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#17211A] mt-1">
            {diseaseScans.length}
          </p>
          <p className="text-[11px] text-[#526157] mt-1 truncate">
            {diseaseScans[0]?.title || 'No leaf scans yet'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('yield')}
          className="bg-white border border-[#D7E2D2] hover:border-[#166534] rounded-2xl p-4 text-left transition-colors"
        >
          <p className="text-xs text-[#526157]">Yield Summaries</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#166534] mt-1">
            {yieldForecasts.length}
          </p>
          <p className="text-[11px] text-[#526157] mt-1 truncate">
            {yieldForecasts[0]?.title || 'Estimate harvest output'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('farms')}
          className="bg-white border border-[#D7E2D2] hover:border-[#166534] rounded-2xl p-4 text-left transition-colors"
        >
          <p className="text-xs text-[#526157]">Logged Field Activities</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#17211A] mt-1">
            {farmActivities.length}
          </p>
          <p className="text-[11px] text-[#526157] mt-1 truncate">
            {farmActivities[0]?.summary || 'Log sowing or irrigation'}
          </p>
        </button>
      </div>

      {/* Live Weather + 7-Day Rainfall Chart & Regional Advisories */}
      <div className="grid lg:grid-cols-12 gap-5 items-stretch">
        <section className="lg:col-span-7 bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold text-[#17211A]">
                {t.sections.fieldWeather}
              </h3>
              <p className="text-xs text-[#526157]">
                {weather
                  ? `${weather.locationLabel} · Open-Meteo (${new Date(weather.fetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`
                  : 'Open-Meteo Meteorological Service'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('weather')}
              className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold text-[#166534] hover:bg-[#DCFCE7] transition-colors inline-flex items-center gap-1 whitespace-nowrap"
            >
              7-Day Forecast
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {weatherLoading && !weather ? (
            <SkeletonRows count={2} />
          ) : weatherError && !weather ? (
            <ErrorAlert
              message={weatherError}
              onRetry={() => void refreshWeather()}
            />
          ) : weather ? (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3 py-3 border-y border-[#D7E2D2]">
                <div className="flex items-center gap-2.5">
                  <Droplets className="w-4 h-4 text-[#166534] shrink-0" aria-hidden="true" />
                  <div>
                    <p className="text-[11px] text-[#526157]">Humidity</p>
                    <p className="font-mono tabular-nums text-sm font-semibold">
                      {weather.current.humidityPct}%
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <Wind className="w-4 h-4 text-[#166534] shrink-0" aria-hidden="true" />
                  <div>
                    <p className="text-[11px] text-[#526157]">Wind</p>
                    <p className="font-mono tabular-nums text-sm font-semibold">
                      {weather.current.windSpeedKmh} km/h
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <CloudSun className="w-4 h-4 text-[#166534] shrink-0" aria-hidden="true" />
                  <div>
                    <p className="text-[11px] text-[#526157]">Today Rain</p>
                    <p className="font-mono tabular-nums text-sm font-semibold">
                      {weather.daily[0]?.precipitationMm ?? 0} mm
                    </p>
                  </div>
                </div>
              </div>

              {/* 7-Day Rainfall & Temp Bar Chart */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-[#526157]">
                  <span className="font-semibold text-[#17211A]">7-Day Rainfall &amp; Temperature</span>
                  <span>mm / °C</span>
                </div>
                <div className="grid grid-cols-7 gap-2 items-end h-28 pt-2 px-2 rounded-2xl bg-[#F5F8F3] border border-[#D7E2D2]">
                  {weather.daily.map((day) => {
                    const barHeightPct = Math.max(8, Math.round((day.precipitationMm / maxDailyRain) * 100));
                    return (
                      <div key={day.date} className="flex flex-col items-center justify-end h-full pb-1.5 gap-1">
                        <span className="font-mono tabular-nums text-[10px] text-[#526157]">
                          {day.precipitationMm > 0 ? `${day.precipitationMm}m` : `${day.tempMaxC}°`}
                        </span>
                        <div className="w-full max-w-[22px] h-14 flex items-end justify-center">
                          <div
                            className={`w-full rounded-t-md transition-all ${
                              day.precipitationMm >= 20
                                ? 'bg-[#14532D]'
                                : day.precipitationMm > 0
                                  ? 'bg-[#166534]'
                                  : 'bg-[#BBF7D0]'
                            }`}
                            style={{ height: `${barHeightPct}%` }}
                            title={`${day.dayLabel}: ${day.precipitationMm} mm, ${day.tempMaxC}°/${day.tempMinC}°C`}
                          />
                        </div>
                        <span className="text-[10px] font-semibold text-[#17211A]">{day.dayLabel}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                {activeAlerts.slice(0, 2).map((alert) => (
                  <div
                    key={alert.id}
                    className={`rounded-xl border px-3.5 py-3 text-sm ${
                      alert.severity === 'critical'
                        ? 'bg-red-50 border-red-200 text-[#7F1D1D]'
                        : alert.severity === 'warning'
                          ? 'bg-amber-50 border-[#F59E0B]/40 text-[#92400E]'
                          : 'bg-[#DCFCE7] border-[#86EFAC] text-[#14532D]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                        {alert.title}
                      </p>
                      <span className="font-mono tabular-nums text-xs shrink-0">{alert.metric}</span>
                    </div>
                    <p className="text-xs mt-1 opacity-90 leading-relaxed">{alert.action}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <EmptyState
              title="Weather data unavailable"
              description="Open the Weather tab to search your town or retry live Open-Meteo data."
              actionLabel="Open Weather"
              onAction={() => setActiveTab('weather')}
            />
          )}
        </section>

        {/* Agricultural Advisories + Recent Activities */}
        <section className="lg:col-span-5 bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-bold text-[#17211A]">
                  {t.sections.regionalAdvisories}
                </h3>
                <p className="text-xs text-[#526157]">Published by agricultural officers</p>
              </div>
              <Megaphone className="w-5 h-5 text-[#6B4E37]" aria-hidden="true" />
            </div>

            {advisories.filter((a) => a.active).length === 0 ? (
              <div className="rounded-2xl bg-[#F5F8F3] border border-[#D7E2D2] p-4 text-xs text-[#526157]">
                No regional advisories active right now. Admin officers can broadcast weather or pest alerts anytime.
              </div>
            ) : (
              <div className="space-y-3 divide-y divide-[#E9EFE6]">
                {advisories
                  .filter((a) => a.active)
                  .slice(0, 2)
                  .map((adv) => (
                    <article key={adv.id} className="pt-3 first:pt-0 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs text-[#526157]">
                        <span className="font-semibold text-[#6B4E37] capitalize">
                          {adv.category} · {adv.severity}
                        </span>
                        <span className="truncate">{adv.region}</span>
                      </div>
                      <h4 className="text-sm font-bold text-[#17211A]">{adv.title}</h4>
                      <p className="text-xs text-[#526157] leading-relaxed">{adv.message}</p>
                    </article>
                  ))}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-[#D7E2D2] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-[#17211A] flex items-center gap-1.5">
                <CalendarDays className="w-4 h-4 text-[#166534]" aria-hidden="true" />
                {t.sections.recentActivities}
              </h3>
              <button
                type="button"
                onClick={() => setActiveTab('farms')}
                className="text-xs font-semibold text-[#166534] hover:underline"
              >
                Log activity
              </button>
            </div>
            {farmActivities.length === 0 ? (
              <p className="text-xs text-[#526157]">
                No sowing, irrigation, or fertilizer logs yet. Record field activities in Profile &amp; Farms.
              </p>
            ) : (
              <div className="space-y-2">
                {farmActivities.slice(0, 3).map((act) => (
                  <div key={act.id} className="rounded-xl bg-[#F5F8F3] border border-[#D7E2D2] px-3 py-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold capitalize text-[#14532D]">
                        {act.activityType.replace('_', ' ')} · {act.farmName}
                      </span>
                      <span className="font-mono text-[11px] text-[#526157]">{act.date}</span>
                    </div>
                    <p className="text-[#17211A] mt-0.5 truncate">{act.summary}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* AI Recommendations Highlight */}
      {aiRecommendations.length > 0 && (
        <section className="bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-[#17211A]">Latest AI Recommendations</h3>
            <button
              type="button"
              onClick={() => setActiveTab('decision')}
              className="text-xs font-semibold text-[#166534] hover:underline"
            >
              Open Decision Engine
            </button>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {aiRecommendations.slice(0, 2).map((rec) => (
              <div key={rec.id} className="rounded-2xl bg-[#F5F8F3] border border-[#D7E2D2] p-4 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-[#526157]">
                  <span className="font-semibold uppercase text-[#166534]">{rec.moduleType}</span>
                  <span>{rec.farmName}</span>
                </div>
                <h4 className="text-sm font-bold text-[#17211A]">{rec.title}</h4>
                <p className="text-xs text-[#526157] leading-relaxed">{rec.summary}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Field Modules Grid */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h3 className="font-display text-lg font-bold text-[#17211A]">{t.sections.fieldModules}</h3>
          <span className="text-xs text-[#526157]">Tap any tool to start</span>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {MODULE_LAUNCHERS.map((mod) => {
            const Icon = mod.icon;
            return (
              <button
                key={mod.tab}
                type="button"
                onClick={() => setActiveTab(mod.tab)}
                className="group bg-white border border-[#D7E2D2] hover:border-[#166534] rounded-2xl p-5 text-left transition-colors flex flex-col justify-between gap-3 min-h-[124px]"
              >
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-[#DCFCE7] text-[#166534] flex items-center justify-center">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <ArrowRight
                    className="w-4 h-4 text-[#526157] group-hover:text-[#166534] group-hover:translate-x-0.5 transition-transform"
                    aria-hidden="true"
                  />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-[#17211A]">{mod.title}</h4>
                  <p className="text-xs text-[#526157] mt-1 leading-relaxed">{mod.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Persisted Analysis History */}
      <section className="bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-bold text-[#17211A]">
              {t.sections.savedHistory}
            </h3>
            <p className="text-xs text-[#526157]">
              Your past crop plans, leaf scans, yield estimates, and 7-day field plans
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#E9EFE6] overflow-x-auto">
            {(['all', 'crop', 'disease', 'yield', 'decision'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setHistoryFilter(tab)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors whitespace-nowrap ${
                  historyFilter === tab
                    ? 'bg-white text-[#14532D] shadow-xs'
                    : 'text-[#526157] hover:text-[#17211A]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {dataLoading ? (
          <SkeletonRows count={2} />
        ) : filteredAnalyses.length === 0 ? (
          <EmptyState
            title="No saved analyses in this view"
            description="Run a crop recommendation, leaf disease scan, or yield forecast to save your first report here."
            actionLabel="Open Crop Advisor"
            onAction={() => setActiveTab('crop')}
          />
        ) : (
          <div className="divide-y divide-[#E9EFE6]">
            {filteredAnalyses.slice(0, 8).map((item) => (
              <div
                key={item.id}
                className="py-4 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#526157]">
                    <span className="font-semibold uppercase text-[#166534]">{item.moduleType}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.farmName}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        item.source === 'LIVE_OLLAMA'
                          ? 'text-[#14532D] font-medium'
                          : 'text-[#92400E] font-medium'
                      }
                    >
                      {item.source === 'LIVE_OLLAMA' ? `Live (${item.model})` : `Rule Baseline (${item.model})`}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-[#17211A]">{item.title}</h4>
                  <p className="text-xs text-[#526157] leading-relaxed">{item.summary}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void deleteAnalysis(item.id)}
                  aria-label={`Delete analysis ${item.title}`}
                  className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl border border-[#D7E2D2] text-[#526157] hover:text-[#DC2626] hover:border-red-200 hover:bg-red-50 transition-colors self-start shrink-0 inline-flex items-center justify-center"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
