import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  Megaphone,
  RefreshCw,
  Search,
  Server,
  Shield,
  Trash2,
  Users,
} from 'lucide-react';
import { useAgri } from '../context/AgriContext';
import { firebaseMeta } from '../lib/firebase';
import { acresToHectares } from '../data/indianLocations';
import { validateAdvisoryInput } from '../utils/agronomy';
import { EmptyState, ErrorAlert } from './SourceNotice';
import type { AdvisoryCategory, AdvisorySeverity } from '../types/agrismart';

export function AdminDashboard() {
  const {
    isAdmin,
    activeTab,
    allUsers,
    allFarms,
    allAnalyses,
    advisories,
    systemStatus,
    adminTelemetry,
    refreshAdminTelemetry,
    createAdvisory,
    toggleAdvisory,
    deleteAdvisory,
  } = useAgri();

  // Advisory Form
  const [title, setTitle] = useState('');
  const [region, setRegion] = useState('Anand & Central Gujarat');
  const [category, setCategory] = useState<AdvisoryCategory>('weather');
  const [severity, setSeverity] = useState<AdvisorySeverity>('warning');
  const [message, setMessage] = useState('');
  const [advErrors, setAdvErrors] = useState<Record<string, string>>({});
  const [advSaving, setAdvSaving] = useState(false);
  const [advApiError, setAdvApiError] = useState<string | null>(null);
  const [advSuccess, setAdvSuccess] = useState(false);
  const [refreshingTelemetry, setRefreshingTelemetry] = useState(false);

  // Farmer directory search
  const [searchTerm, setSearchTerm] = useState('');

  if (!isAdmin) {
    return (
      <EmptyState
        title="Administrator access required"
        description="This workspace is reserved exclusively for the authorized AgriSmart administrator account."
      />
    );
  }

  const totalAcres = allFarms.reduce((acc, f) => acc + Number(f.areaAcres || 0), 0);
  const totalHectares = acresToHectares(totalAcres);
  const activeAdvisoriesCount = advisories.filter((a) => a.active).length;

  const cropAnalysisCount = allAnalyses.filter((a) => a.moduleType === 'crop').length;
  const diseaseAnalysisCount = allAnalyses.filter((a) => a.moduleType === 'disease').length;
  const farmerUsers = allUsers.filter((u) => u.role !== 'admin');
  const recentActiveThreshold = Date.now() - 7 * 86400_000;
  const activeUsers7d = allUsers.filter(
    (u) => new Date(u.updatedAt || u.createdAt).getTime() >= recentActiveThreshold
  ).length;

  const handleRefreshTelemetry = async () => {
    setRefreshingTelemetry(true);
    try {
      await refreshAdminTelemetry();
    } finally {
      setRefreshingTelemetry(false);
    }
  };

  const handlePublishAdvisory = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdvApiError(null);
    setAdvSuccess(false);

    const check = validateAdvisoryInput({ title, region, category, severity, message });
    if (!check.valid) {
      setAdvErrors(check.errors);
      return;
    }
    setAdvErrors({});
    setAdvSaving(true);

    try {
      await createAdvisory({
        title: title.trim(),
        region: region.trim(),
        category,
        severity,
        message: message.trim(),
        active: true,
      });
      setTitle('');
      setMessage('');
      setAdvSuccess(true);
    } catch (err) {
      setAdvApiError(err instanceof Error ? err.message : 'Unable to publish regional advisory.');
    } finally {
      setAdvSaving(false);
    }
  };

  // --- View 1: Admin Overview ---
  if (activeTab === 'admin-overview') {
    return (
      <div className="space-y-6">
        <section className="bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[#6B4E37]">
                Administrator Console · Firebase Cloud &amp; Server Telemetry
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#17211A] mt-0.5">
                Platform Operations &amp; Health
              </h2>
            </div>
            <button
              type="button"
              onClick={() => void handleRefreshTelemetry()}
              disabled={refreshingTelemetry}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-[#D7E2D2] bg-[#F5F8F3] text-xs font-semibold text-[#14532D] hover:border-[#166534] inline-flex items-center gap-1.5 self-start sm:self-auto"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshingTelemetry ? 'animate-spin' : ''}`} />
              Refresh Health
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 pt-4 border-t border-[#D7E2D2]">
            <div>
              <p className="text-xs text-[#526157]">Registered Farmers</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-[#17211A] mt-0.5">
                {farmerUsers.length}
              </p>
              <p className="text-[11px] text-[#526157]">{activeUsers7d} active (7d)</p>
            </div>
            <div>
              <p className="text-xs text-[#526157]">Farm Statistics</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-[#166534] mt-0.5">
                {allFarms.length} plots
              </p>
              <p className="text-[11px] text-[#526157]">
                {totalAcres.toFixed(1)} ac ({totalHectares} ha)
              </p>
            </div>
            <div>
              <p className="text-xs text-[#526157]">Crop Recommendation Usage</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-[#17211A] mt-0.5">
                {cropAnalysisCount}
              </p>
              <p className="text-[11px] text-[#526157]">
                Session API calls: {adminTelemetry?.moduleUsage.crop ?? 0}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#526157]">Disease Detection Usage</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-[#17211A] mt-0.5">
                {diseaseAnalysisCount}
              </p>
              <p className="text-[11px] text-[#526157]">
                Session API calls: {adminTelemetry?.moduleUsage.disease ?? 0}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#526157]">Active Advisories</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-[#6B4E37] mt-0.5">
                {activeAdvisoriesCount}
              </p>
              <p className="text-[11px] text-[#526157]">
                Total API reqs: {adminTelemetry?.requestsTotal ?? 0}
              </p>
            </div>
          </div>
        </section>

        {/* AI, Weather & System Health Matrix */}
        <section className="bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Server className="w-5 h-5 text-[#166534]" aria-hidden="true" />
              <h3 className="font-display text-lg font-bold text-[#17211A]">
                System Health, AI &amp; Weather Services
              </h3>
            </div>
            <span
              className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                adminTelemetry?.status === 'degraded'
                  ? 'bg-amber-50 text-[#92400E]'
                  : 'bg-[#DCFCE7] text-[#14532D]'
              }`}
            >
              System: {adminTelemetry?.status === 'degraded' ? 'Degraded' : 'Healthy'} · Uptime{' '}
              {adminTelemetry?.uptimeSeconds ?? systemStatus?.uptimeSeconds ?? 0}s
            </span>
          </div>

          <div className="grid sm:grid-cols-3 gap-4 text-sm">
            <div className="rounded-2xl border border-[#D7E2D2] bg-[#F5F8F3] p-4 space-y-1.5">
              <p className="text-xs text-[#526157]">AI Service Status (Ollama Cloud)</p>
              <p className="font-semibold text-[#17211A]">
                {systemStatus?.ollamaConfigured
                  ? `Configured (${systemStatus.ollamaHost})`
                  : 'Offline / Unconfigured (Key unset)'}
              </p>
              <p className="font-mono text-xs text-[#526157]">
                Text: {systemStatus?.textModel || 'llama3.2'} / {systemStatus?.alternativeTextModel || 'qwen2.5'}
              </p>
              <p className="font-mono text-xs text-[#526157]">
                Vision: {systemStatus?.visionModel || 'llama3.2-vision'} (
                {adminTelemetry?.aiStatus.visionSupported === true
                  ? 'Verified'
                  : adminTelemetry?.aiStatus.visionSupported === false
                    ? 'Unavailable'
                    : 'Untested'}
                )
              </p>
              {adminTelemetry?.aiStatus.lastError && (
                <p className="text-[11px] text-[#DC2626] truncate" title={adminTelemetry.aiStatus.lastError}>
                  Last error: {adminTelemetry.aiStatus.lastError}
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-[#D7E2D2] bg-[#F5F8F3] p-4 space-y-1.5">
              <p className="text-xs text-[#526157]">Weather Service Status</p>
              <p className="font-semibold text-[#14532D]">Open-Meteo Live API</p>
              <p className="text-xs text-[#526157]">
                Last check:{' '}
                <strong className="text-[#17211A]">
                  {adminTelemetry?.weatherStatus.lastStatus || 'untested'}
                </strong>
              </p>
              {adminTelemetry?.weatherStatus.lastError && (
                <p className="text-[11px] text-[#DC2626] truncate">
                  {adminTelemetry.weatherStatus.lastError}
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-[#D7E2D2] bg-[#F5F8F3] p-4 space-y-1.5">
              <p className="text-xs text-[#526157]">Database &amp; Auth</p>
              <p className="font-semibold text-[#17211A]">
                {systemStatus?.firebaseConfigPresent ? 'Firebase Auth & Firestore Active' : 'Unconfigured'}
              </p>
              <p className="font-mono text-xs text-[#526157] truncate">
                Project: {firebaseMeta.projectId || 'Unset'}
              </p>
            </div>
          </div>
        </section>

        {/* Error Monitoring Panel */}
        <section className="bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-[#17211A] flex items-center gap-2">
              <Activity className="w-5 h-5 text-[#166534]" aria-hidden="true" />
              Backend Error Monitoring ({adminTelemetry?.recentErrors.length ?? 0})
            </h3>
          </div>
          {!adminTelemetry || adminTelemetry.recentErrors.length === 0 ? (
            <div className="rounded-2xl bg-[#DCFCE7]/60 border border-[#86EFAC] p-4 text-xs text-[#14532D] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              No backend server or upstream API errors recorded in the current runtime.
            </div>
          ) : (
            <div className="divide-y divide-[#E9EFE6] text-xs">
              {adminTelemetry.recentErrors.slice(0, 10).map((err) => (
                <div key={err.id} className="py-2.5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono font-semibold text-[#DC2626]">
                      HTTP {err.status} · {err.route}
                    </p>
                    <p className="text-[#17211A] mt-0.5 break-words">{err.message}</p>
                  </div>
                  <span className="font-mono text-[11px] text-[#526157] shrink-0">
                    {new Date(err.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent Platform Analyses */}
        <section className="bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-3">
          <h3 className="font-display text-lg font-bold text-[#17211A]">
            Recent Farmer Analyses &amp; Disease Scans
          </h3>
          {allAnalyses.length === 0 ? (
            <EmptyState
              title="No analyses recorded yet"
              description="Farmer crop recommendations, leaf disease detections, and yield forecasts will show up here for officer review."
            />
          ) : (
            <div className="divide-y divide-[#E9EFE6]">
              {allAnalyses.slice(0, 8).map((item) => (
                <div key={item.id} className="py-3.5 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#526157]">
                    <span className="font-semibold uppercase text-[#166534]">{item.moduleType}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.farmName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#6B4E37]">Severity: {item.severity}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.source === 'LIVE_OLLAMA' ? `Live (${item.model})` : item.source}</span>
                  </div>
                  <p className="text-sm font-bold text-[#17211A]">{item.title}</p>
                  <p className="text-xs text-[#526157]">{item.summary}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  // --- View 2: Farmers & Plots Directory ---
  if (activeTab === 'admin-farmers') {
    const q = searchTerm.trim().toLowerCase();
    const filteredFarms = q
      ? allFarms.filter(
          (f) =>
            f.name.toLowerCase().includes(q) ||
            f.district.toLowerCase().includes(q) ||
            f.state.toLowerCase().includes(q) ||
            (f.currentCrop || '').toLowerCase().includes(q)
        )
      : allFarms;

    return (
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#17211A]">
              Farmers &amp; Registered Farm Plots
            </h2>
            <p className="text-sm text-[#526157]">
              Inspect registered farmer accounts, acreage, soil profiles, and active seasons.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search
              className="w-4 h-4 text-[#526157] absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <label htmlFor="admin-farm-search" className="sr-only">
              Filter farm plots
            </label>
            <input
              id="admin-farm-search"
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter by plot, district, or crop..."
              className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-[#D7E2D2] bg-white text-sm focus:outline-none focus:border-[#166534]"
            />
          </div>
        </div>

        <section className="bg-white border border-[#D7E2D2] rounded-3xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-[#D7E2D2] flex items-center gap-2">
            <Users className="w-4 h-4 text-[#166534]" aria-hidden="true" />
            <h3 className="font-display text-base font-bold text-[#17211A]">
              Farm Plots ({filteredFarms.length})
            </h3>
          </div>
          {filteredFarms.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No matching farm plots"
                description="Try clearing your search filter to see all registered plots."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F5F8F3] border-b border-[#D7E2D2] text-xs text-[#526157]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Plot Name</th>
                    <th className="py-3 px-4 font-semibold">Location</th>
                    <th className="py-3 px-4 font-semibold text-right">Acres</th>
                    <th className="py-3 px-4 font-semibold">Soil &amp; Irrigation</th>
                    <th className="py-3 px-4 font-semibold">Season / Crop</th>
                    <th className="py-3 px-4 font-semibold text-right">NPK · pH</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9EFE6]">
                  {filteredFarms.map((farm) => (
                    <tr key={farm.id} className="hover:bg-[#F5F8F3]/60">
                      <td className="py-3 px-4 font-semibold text-[#17211A]">{farm.name}</td>
                      <td className="py-3 px-4 text-[#526157]">
                        {farm.district}, {farm.state}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-right">
                        {farm.areaAcres}
                      </td>
                      <td className="py-3 px-4 text-[#526157]">
                        {farm.soilType} · {farm.irrigationType}
                      </td>
                      <td className="py-3 px-4 text-[#17211A]">
                        {farm.season} · {farm.currentCrop || 'Open'}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-right text-xs">
                        {farm.nitrogen}-{farm.phosphorus}-{farm.potassium} · {farm.soilPh}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    );
  }

  // --- View 3: Regional Advisories Broadcast ---
  if (activeTab === 'admin-advisories') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#17211A]">
            Regional Farmer Advisories
          </h2>
          <p className="text-sm text-[#526157] mt-1">
            Publish weather warnings, pest alerts, or soil advisories that appear directly on
            farmers&apos; dashboards.
          </p>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handlePublishAdvisory}
            noValidate
            className="lg:col-span-5 bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-4"
          >
            <h3 className="font-display text-lg font-bold text-[#17211A] flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-[#166534]" aria-hidden="true" />
              Broadcast New Advisory
            </h3>

            {advApiError && <ErrorAlert message={advApiError} />}
            {advSuccess && (
              <div className="rounded-xl border border-[#86EFAC] bg-[#DCFCE7] px-3.5 py-2.5 text-xs font-semibold text-[#14532D] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                Advisory published and visible to farmers.
              </div>
            )}

            <div>
              <label htmlFor="adv-title" className="block text-xs font-semibold text-[#17211A] mb-1">
                Advisory Headline
              </label>
              <input
                id="adv-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Heavy Monsoon Drainage Advisory"
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] text-sm focus:outline-none focus:border-[#166534]"
              />
              {advErrors.title && <p className="text-xs text-[#DC2626] mt-1">{advErrors.title}</p>}
            </div>

            <div>
              <label htmlFor="adv-region" className="block text-xs font-semibold text-[#17211A] mb-1">
                Target District / Region
              </label>
              <input
                id="adv-region"
                type="text"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] text-sm focus:outline-none focus:border-[#166534]"
              />
              {advErrors.region && <p className="text-xs text-[#DC2626] mt-1">{advErrors.region}</p>}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="adv-category" className="block text-xs font-semibold text-[#17211A] mb-1">
                  Category
                </label>
                <select
                  id="adv-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as AdvisoryCategory)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] bg-[#F5F8F3] text-sm"
                >
                  <option value="weather">Weather</option>
                  <option value="pest">Pest &amp; Disease</option>
                  <option value="soil">Soil &amp; Fertilizer</option>
                  <option value="market">Market / Mandi</option>
                </select>
              </div>
              <div>
                <label htmlFor="adv-severity" className="block text-xs font-semibold text-[#17211A] mb-1">
                  Severity
                </label>
                <select
                  id="adv-severity"
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as AdvisorySeverity)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] bg-[#F5F8F3] text-sm"
                >
                  <option value="info">Info</option>
                  <option value="warning">Warning</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="adv-message" className="block text-xs font-semibold text-[#17211A] mb-1">
                Plain-Language Action Steps
              </label>
              <textarea
                id="adv-message"
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write clear steps farmers can take today..."
                className="w-full px-3 py-2.5 rounded-xl border border-[#D7E2D2] text-sm focus:outline-none focus:border-[#166534]"
              />
              {advErrors.message && <p className="text-xs text-[#DC2626] mt-1">{advErrors.message}</p>}
            </div>

            <button
              type="submit"
              disabled={advSaving}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#166534] text-white text-sm font-semibold hover:bg-[#14532D] transition-colors disabled:opacity-60"
            >
              {advSaving ? 'Publishing...' : 'Publish Advisory'}
            </button>
          </form>

          <section className="lg:col-span-7 bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-[#17211A]">
              Published Advisories ({advisories.length})
            </h3>
            {advisories.length === 0 ? (
              <EmptyState
                title="No advisories published"
                description="Use the form on the left to publish your first regional farming alert."
              />
            ) : (
              <div className="divide-y divide-[#E9EFE6]">
                {advisories.map((adv) => (
                  <article key={adv.id} className="py-4 first:pt-1 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs text-[#526157]">
                        <span className="font-semibold capitalize text-[#6B4E37]">
                          {adv.category} · {adv.severity}
                        </span>{' '}
                        · {adv.region} ·{' '}
                        <span className={adv.active ? 'text-[#166534] font-semibold' : 'text-[#526157]'}>
                          {adv.active ? 'Active' : 'Paused'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void toggleAdvisory(adv.id, !adv.active)}
                          className="min-h-[36px] px-3 py-1 rounded-lg border border-[#D7E2D2] text-xs font-semibold text-[#17211A] hover:border-[#166534]"
                        >
                          {adv.active ? 'Pause' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteAdvisory(adv.id)}
                          aria-label={`Delete advisory ${adv.title}`}
                          className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[#D7E2D2] text-[#526157] hover:text-[#DC2626] hover:border-red-200"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <h4 className="text-sm font-bold text-[#17211A]">{adv.title}</h4>
                    <p className="text-xs text-[#526157] leading-relaxed">{adv.message}</p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  // --- View 4: Database Schema, Environment Variables & Deployment Guide ---
  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#17211A]">
          Database Schema, Security &amp; Render Deployment
        </h2>
        <p className="text-sm text-[#526157] mt-1">
          Reference for Firestore collections, Ollama Cloud server secrets, and Render production
          deployment.
        </p>
      </div>

      <section className="bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Database className="w-5 h-5 text-[#166534]" aria-hidden="true" />
          <h3 className="font-display text-lg font-bold text-[#17211A]">
            Firestore Collections (`firebase-blueprint.json`)
          </h3>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          {[
            {
              col: '/users/{userId}',
              desc: 'Farmer & admin profiles isolated to owner or admin. Role locked against self-escalation.',
            },
            {
              col: '/admins/{adminId}',
              desc: 'Trusted admin registry verified by security rules alongside configured admin email.',
            },
            {
              col: '/farms/{farmId}',
              desc: 'Farmer plots: acreage, Indian location, soil NPK/pH, sowing/harvest dates, soil lab, previous harvests.',
            },
            {
              col: '/farmActivities/{activityId}',
              desc: 'Sowing, irrigation, fertilizer, spraying, soil test, and harvest logs verified against owned farmId.',
            },
            {
              col: '/analyses/{analysisId}',
              desc: 'Saved crop, disease, yield, and decision reports linked to verified owner farmId.',
            },
            {
              col: '/chatMessages/{messageId}',
              desc: 'Owner-isolated AgriBot conversation turns in English, Hindi, or Gujarati.',
            },
          ].map((item) => (
            <div key={item.col} className="rounded-2xl border border-[#D7E2D2] bg-[#F5F8F3] p-4 space-y-1.5">
              <p className="font-mono font-semibold text-[#14532D]">{item.col}</p>
              <p className="text-[#526157] leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid lg:grid-cols-2 gap-6">
        <section className="bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-[#166534]" aria-hidden="true" />
            <h3 className="font-display text-lg font-bold text-[#17211A]">
              Server Environment Variables
            </h3>
          </div>
          <pre className="rounded-2xl bg-[#17211A] text-[#DCFCE7] p-4 text-xs font-mono overflow-x-auto leading-relaxed">
{`OLLAMA_BASE_URL="https://ollama.com"
OLLAMA_API_KEY="your-ollama-cloud-api-key"
OLLAMA_TEXT_MODEL="llama3.2"
OLLAMA_ALT_TEXT_MODEL="qwen2.5"
OLLAMA_VISION_MODEL="llama3.2-vision"
ADMIN_EMAILS="jatinkanara2006@gmail.com"
PORT="3000"`}
          </pre>
        </section>

        <section className="bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-3">
          <h3 className="font-display text-lg font-bold text-[#17211A] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#F59E0B]" aria-hidden="true" />
            Render Production Verification
          </h3>
          <ol className="space-y-2 text-xs text-[#17211A] leading-relaxed list-decimal pl-4">
            <li>Build command: <code className="font-mono">npm install &amp;&amp; npm run build</code></li>
            <li>Start command: <code className="font-mono">npm start</code></li>
            <li>Health check path: <code className="font-mono">/api/health</code></li>
            <li>Set <code className="font-mono">NODE_ENV=production</code> and <code className="font-mono">OLLAMA_API_KEY</code> in Render Environment Variables.</li>
          </ol>
        </section>
      </div>
    </div>
  );
}
