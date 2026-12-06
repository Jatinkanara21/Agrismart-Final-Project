import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  Megaphone,
  Plus,
  RefreshCw,
  Search,
  Server,
  Shield,
  Trash2,
  Users,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAgri } from '../context/AgriContext';
import { firebaseMeta } from '../lib/firebase';
import { acresToHectares } from '../data/indianLocations';
import { validateAdvisoryInput } from '../utils/agronomy';
import { EmptyState, ErrorAlert } from './SourceNotice';
import type { AdvisoryCategory, AdvisorySeverity, CroppingSeason } from '../types/agrismart';

export function AdminDashboard() {
  const {
    isAdmin,
    isExpert,
    activeTab,
    allUsers,
    allFarms,
    allAnalyses,
    cropsCatalog,
    advisories,
    adminLogs,
    systemStatus,
    adminTelemetry,
    refreshAdminTelemetry,
    updateUserRoleByAdmin,
    saveCropCatalogItem,
    deleteCropCatalogItem,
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

  // Crop Catalog Form
  const [cropName, setCropName] = useState('');
  const [localName, setLocalName] = useState('');
  const [cropSeason, setCropSeason] = useState<CroppingSeason>('Kharif');
  const [waterNeed, setWaterNeed] = useState<'Low' | 'Moderate' | 'High'>('Moderate');
  const [durationDays, setDurationDays] = useState('110–125 days');
  const [avgYield, setAvgYield] = useState('15.0');
  const [sowingWindow, setSowingWindow] = useState('June – July');
  const [fertGuide, setFertGuide] = useState('');
  const [irrigGuide, setIrrigGuide] = useState('');
  const [cropSaving, setCropSaving] = useState(false);
  const [cropError, setCropError] = useState<string | null>(null);

  // Directory search
  const [searchTerm, setSearchTerm] = useState('');

  if (!isAdmin && !isExpert) {
    return (
      <EmptyState
        title="Authorized role required"
        description="This workspace is reserved for verified Administrators and Agricultural Experts."
      />
    );
  }

  const totalAcres = allFarms.reduce((acc, f) => acc + Number(f.areaAcres || 0), 0);
  const totalHectares = acresToHectares(totalAcres);
  const activeAdvisoriesCount = advisories.filter((a) => a.active).length;

  const cropAnalysisCount = allAnalyses.filter((a) => a.moduleType === 'crop').length;
  const diseaseAnalysisCount = allAnalyses.filter((a) => a.moduleType === 'disease').length;
  const yieldAnalysisCount = allAnalyses.filter((a) => a.moduleType === 'yield').length;
  const decisionAnalysisCount = allAnalyses.filter((a) => a.moduleType === 'decision').length;

  const farmerUsers = allUsers.filter((u) => u.role === 'farmer');
  const expertUsers = allUsers.filter((u) => u.role === 'expert');
  const recentActiveThreshold = Date.now() - 7 * 86400_000;
  const activeUsers7d = allUsers.filter(
    (u) => new Date(u.updatedAt || u.createdAt).getTime() >= recentActiveThreshold
  ).length;

  const usageChartData = [
    { module: 'Crops', saved: cropAnalysisCount, apiCalls: adminTelemetry?.moduleUsage.crop ?? 0 },
    { module: 'Disease', saved: diseaseAnalysisCount, apiCalls: adminTelemetry?.moduleUsage.disease ?? 0 },
    { module: 'Yield', saved: yieldAnalysisCount, apiCalls: adminTelemetry?.moduleUsage.yield ?? 0 },
    { module: 'Decision', saved: decisionAnalysisCount, apiCalls: adminTelemetry?.moduleUsage.decision ?? 0 },
  ];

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

  const handleAddCrop = async (e: React.FormEvent) => {
    e.preventDefault();
    setCropError(null);
    if (cropName.trim().length < 2) {
      setCropError('Enter a crop name (at least 2 characters).');
      return;
    }
    setCropSaving(true);
    try {
      await saveCropCatalogItem({
        cropName: cropName.trim(),
        localName: localName.trim() || cropName.trim(),
        season: cropSeason,
        preferredSoils: ['Alluvial', 'Black Cotton'],
        phMin: 6.0,
        phMax: 7.8,
        tempMinC: 18,
        tempMaxC: 36,
        rainMinMm: 300,
        rainMaxMm: 1200,
        waterNeed,
        durationDays: durationDays.trim() || '110 days',
        avgYieldQuintalsPerAcre: Number(avgYield) || 12,
        sowingWindow: sowingWindow.trim() || 'Seasonal',
        fertilizerGuidance: fertGuide.trim() || 'Follow soil-test-based NPK doses.',
        irrigationGuidance: irrigGuide.trim() || 'Irrigate during critical flowering stages.',
      });
      setCropName('');
      setLocalName('');
      setFertGuide('');
      setIrrigGuide('');
    } catch (err) {
      setCropError(err instanceof Error ? err.message : 'Unable to save crop record.');
    } finally {
      setCropSaving(false);
    }
  };

  const downloadCsvReport = () => {
    const rows = [
      ['Plot Name', 'State', 'District', 'Acres', 'Soil Type', 'Irrigation', 'Season', 'Current Crop', 'N', 'P', 'K', 'pH'],
      ...allFarms.map((f) => [
        f.name,
        f.state,
        f.district,
        String(f.areaAcres),
        f.soilType,
        f.irrigationType,
        f.season,
        f.currentCrop || 'Open',
        String(f.nitrogen),
        String(f.phosphorus),
        String(f.potassium),
        String(f.soilPh),
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `agrismart-farms-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // --- Crop Data Management View (Shared by Expert & Admin) ---
  if (activeTab === 'admin-crops' || activeTab === 'expert-crops') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#17211A]">
            Indian Crop Data Catalog
          </h2>
          <p className="text-sm text-[#526157] mt-1">
            Manage Kharif, Rabi, and Zaid crop benchmarks, sowing windows, and irrigation guidance.
          </p>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleAddCrop}
            className="lg:col-span-5 bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-3.5 shadow-xs"
          >
            <h3 className="font-display text-lg font-bold text-[#17211A] flex items-center gap-2">
              <Plus className="w-5 h-5 text-[#166534]" />
              Add Crop Entry
            </h3>
            {cropError && <ErrorAlert message={cropError} />}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Crop Name</label>
                <input
                  type="text"
                  value={cropName}
                  onChange={(e) => setCropName(e.target.value)}
                  placeholder="e.g. Soybean"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#D7E2D2] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Local Name</label>
                <input
                  type="text"
                  value={localName}
                  onChange={(e) => setLocalName(e.target.value)}
                  placeholder="e.g. Soyabean"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#D7E2D2] text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-semibold mb-1">Season</label>
                <select
                  value={cropSeason}
                  onChange={(e) => setCropSeason(e.target.value as CroppingSeason)}
                  className="w-full min-h-[42px] px-2 rounded-xl border border-[#D7E2D2] bg-[#F8FAF7] text-xs"
                >
                  <option value="Kharif">Kharif</option>
                  <option value="Rabi">Rabi</option>
                  <option value="Zaid">Zaid</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Water Need</label>
                <select
                  value={waterNeed}
                  onChange={(e) => setWaterNeed(e.target.value as 'Low' | 'Moderate' | 'High')}
                  className="w-full min-h-[42px] px-2 rounded-xl border border-[#D7E2D2] bg-[#F8FAF7] text-xs"
                >
                  <option value="Low">Low</option>
                  <option value="Moderate">Moderate</option>
                  <option value="High">High</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Avg Yield (qtl/ac)</label>
                <input
                  type="number"
                  step="0.1"
                  value={avgYield}
                  onChange={(e) => setAvgYield(e.target.value)}
                  className="w-full min-h-[42px] px-2.5 rounded-xl border border-[#D7E2D2] font-mono text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Duration</label>
                <input
                  type="text"
                  value={durationDays}
                  onChange={(e) => setDurationDays(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#D7E2D2] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Sowing Window</label>
                <input
                  type="text"
                  value={sowingWindow}
                  onChange={(e) => setSowingWindow(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#D7E2D2] text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Fertilizer Guidance</label>
              <input
                type="text"
                value={fertGuide}
                onChange={(e) => setFertGuide(e.target.value)}
                placeholder="Basal NPK + split Urea guidance"
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#D7E2D2] text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Irrigation Guidance</label>
              <input
                type="text"
                value={irrigGuide}
                onChange={(e) => setIrrigGuide(e.target.value)}
                placeholder="Critical growth stages requiring moisture"
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#D7E2D2] text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={cropSaving}
              className="w-full min-h-[46px] rounded-xl bg-[#166534] text-white text-sm font-semibold hover:bg-[#14532D] disabled:opacity-60"
            >
              {cropSaving ? 'Saving crop...' : 'Save to Crop Catalog'}
            </button>
          </form>

          <section className="lg:col-span-7 bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-4 shadow-xs">
            <h3 className="font-display text-lg font-bold text-[#17211A]">
              Active Crop Catalog ({cropsCatalog.length})
            </h3>
            <div className="divide-y divide-[#E9EFE6]">
              {cropsCatalog.map((crop) => (
                <article key={crop.id} className="py-3.5 first:pt-1 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#166534]">
                        {crop.season} · {crop.waterNeed} Water · {crop.durationDays}
                      </p>
                      <h4 className="text-sm font-bold text-[#17211A]">
                        {crop.cropName} ({crop.localName})
                      </h4>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#14532D]">
                        ~{crop.avgYieldQuintalsPerAcre} qtl/ac
                      </span>
                      {crop.createdBy !== 'system' && (
                        <button
                          type="button"
                          onClick={() => void deleteCropCatalogItem(crop.id)}
                          aria-label={`Delete ${crop.cropName}`}
                          className="p-1.5 rounded-lg border border-[#D7E2D2] text-[#526157] hover:text-[#DC2626]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-[#526157]">{crop.fertilizerGuidance}</p>
                </article>
              ))}
            </div>
          </section>
        </div>
      </div>
    );
  }

  // --- Regional Advisories & Notifications View (Shared by Expert & Admin) ---
  if (activeTab === 'admin-advisories' || activeTab === 'expert-advisories') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#17211A]">
            Regional Advisories &amp; Farmer Notifications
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
            className="lg:col-span-5 bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-4 shadow-xs"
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
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] bg-[#F8FAF7] text-sm"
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
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] bg-[#F8FAF7] text-sm"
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

          <section className="lg:col-span-7 bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-4 shadow-xs">
            <h3 className="font-display text-lg font-bold text-[#17211A]">
              Published Notifications ({advisories.length})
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

  // Strictly Admin-Only Views below
  if (!isAdmin) {
    return (
      <EmptyState
        title="Administrator access required"
        description="System operations, user role management, and reports are restricted to Administrators."
      />
    );
  }

  // --- Admin View 1: Overview, Telemetry & Charts ---
  if (activeTab === 'admin-overview') {
    return (
      <div className="space-y-6">
        <section className="bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-7 space-y-5 shadow-xs">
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
              className="min-h-[40px] px-4 py-2 rounded-xl border border-[#D7E2D2] bg-[#F8FAF7] text-xs font-semibold text-[#14532D] hover:border-[#166534] inline-flex items-center gap-1.5 self-start sm:self-auto"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshingTelemetry ? 'animate-spin' : ''}`} />
              Refresh Health
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 pt-4 border-t border-[#D7E2D2]">
            <div>
              <p className="text-xs text-[#526157]">Registered Users</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-[#17211A] mt-0.5">
                {farmerUsers.length}F / {expertUsers.length}E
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
              <p className="text-xs text-[#526157]">Crop Recommendations</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-[#17211A] mt-0.5">
                {cropAnalysisCount}
              </p>
              <p className="text-[11px] text-[#526157]">
                API calls: {adminTelemetry?.moduleUsage.crop ?? 0}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#526157]">Disease Detections</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-[#17211A] mt-0.5">
                {diseaseAnalysisCount}
              </p>
              <p className="text-[11px] text-[#526157]">
                API calls: {adminTelemetry?.moduleUsage.disease ?? 0}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#526157]">Active Notifications</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-[#6B4E37] mt-0.5">
                {activeAdvisoriesCount}
              </p>
              <p className="text-[11px] text-[#526157]">
                API reqs: {adminTelemetry?.requestsTotal ?? 0}
              </p>
            </div>
          </div>
        </section>

        {/* Recharts Module Usage Chart + Service Health */}
        <div className="grid lg:grid-cols-12 gap-5">
          <section className="lg:col-span-6 bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-3 shadow-xs">
            <h3 className="font-display text-lg font-bold text-[#17211A]">
              Module Usage &amp; Activity Chart
            </h3>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={usageChartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E9EFE6" />
                  <XAxis dataKey="module" tick={{ fontSize: 12, fill: '#526157' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#526157' }} />
                  <Tooltip />
                  <Bar dataKey="saved" name="Saved Records" fill="#166534" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="apiCalls" name="Session API Calls" fill="#22C55E" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="lg:col-span-6 bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Server className="w-5 h-5 text-[#166534]" aria-hidden="true" />
                <h3 className="font-display text-lg font-bold text-[#17211A]">
                  API, AI &amp; Weather Health
                </h3>
              </div>
              <span
                className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                  adminTelemetry?.status === 'degraded'
                    ? 'bg-amber-50 text-[#92400E]'
                    : 'bg-[#DCFCE7] text-[#14532D]'
                }`}
              >
                {adminTelemetry?.status === 'degraded' ? 'Degraded' : 'Healthy'} · Uptime{' '}
                {adminTelemetry?.uptimeSeconds ?? systemStatus?.uptimeSeconds ?? 0}s
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="rounded-2xl border border-[#D7E2D2] bg-[#F8FAF7] p-3.5 space-y-1">
                <p className="text-[#526157]">AI Service Status (Ollama Cloud)</p>
                <p className="font-semibold text-[#17211A]">
                  {systemStatus?.ollamaConfigured
                    ? `Configured (${systemStatus.ollamaHost})`
                    : 'Offline / Unconfigured (Key unset)'}
                </p>
                <p className="font-mono text-[#526157]">
                  Text: {systemStatus?.textModel || 'llama3.2'} / {systemStatus?.alternativeTextModel || 'qwen2.5'} · Vision: {systemStatus?.visionModel || 'llama3.2-vision'}
                </p>
              </div>
              <div className="rounded-2xl border border-[#D7E2D2] bg-[#F8FAF7] p-3.5 space-y-1">
                <p className="text-[#526157]">Weather &amp; Firebase Status</p>
                <p className="font-semibold text-[#14532D]">
                  Open-Meteo ({adminTelemetry?.weatherStatus.lastStatus || 'untested'}) · Firebase Project:{' '}
                  {firebaseMeta.projectId || 'Unset'}
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* Error Logs */}
        <section className="bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-3 shadow-xs">
          <h3 className="font-display text-lg font-bold text-[#17211A] flex items-center gap-2">
            <Activity className="w-5 h-5 text-[#166534]" aria-hidden="true" />
            Error Monitoring ({adminTelemetry?.recentErrors.length ?? 0})
          </h3>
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
      </div>
    );
  }

  // --- Admin View 2: Farmers, User Roles & Plots ---
  if (activeTab === 'admin-farmers') {
    const q = searchTerm.trim().toLowerCase();
    const filteredUsers = q
      ? allUsers.filter(
          (u) =>
            u.displayName.toLowerCase().includes(q) ||
            u.email.toLowerCase().includes(q) ||
            u.district.toLowerCase().includes(q) ||
            u.state.toLowerCase().includes(q)
        )
      : allUsers;

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#17211A]">
              Farmer &amp; User Role Management
            </h2>
            <p className="text-sm text-[#526157]">
              Inspect user accounts, assign Farmer or Agricultural Expert roles, and review farm plots.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search
              className="w-4 h-4 text-[#526157] absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter users by name, email, district..."
              className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-[#D7E2D2] bg-white text-sm"
            />
          </div>
        </div>

        <section className="bg-white border border-[#D7E2D2] rounded-3xl overflow-hidden shadow-xs">
          <div className="p-4 sm:p-5 border-b border-[#D7E2D2] flex items-center gap-2">
            <Users className="w-4 h-4 text-[#166534]" aria-hidden="true" />
            <h3 className="font-display text-base font-bold text-[#17211A]">
              Registered Accounts ({filteredUsers.length})
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F8FAF7] border-b border-[#D7E2D2] text-xs text-[#526157]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Name</th>
                  <th className="py-3 px-4 font-semibold">Email</th>
                  <th className="py-3 px-4 font-semibold">Location</th>
                  <th className="py-3 px-4 font-semibold">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9EFE6]">
                {filteredUsers.map((u) => (
                  <tr key={u.uid}>
                    <td className="py-3 px-4 font-semibold text-[#17211A]">{u.displayName}</td>
                    <td className="py-3 px-4 text-[#526157] font-mono text-xs">{u.email}</td>
                    <td className="py-3 px-4 text-[#526157]">
                      {u.district}, {u.state}
                    </td>
                    <td className="py-3 px-4">
                      {u.role === 'admin' ? (
                        <span className="text-xs font-bold text-[#14532D] bg-[#DCFCE7] px-2.5 py-1 rounded-full">
                          Administrator
                        </span>
                      ) : (
                        <select
                          aria-label={`Role for ${u.displayName}`}
                          value={u.role}
                          onChange={(e) =>
                            void updateUserRoleByAdmin(u.uid, e.target.value as 'farmer' | 'expert')
                          }
                          className="min-h-[34px] px-2.5 rounded-lg border border-[#D7E2D2] bg-[#F8FAF7] text-xs font-semibold"
                        >
                          <option value="farmer">Farmer</option>
                          <option value="expert">Agricultural Expert</option>
                        </select>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    );
  }

  // --- Admin View 3: Reports & Audit Logs ---
  if (activeTab === 'admin-reports') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#17211A]">
              Platform Reports &amp; Audit Logs
            </h2>
            <p className="text-sm text-[#526157]">
              Download CSV summaries of registered farm plots and inspect administrative actions.
            </p>
          </div>
          <button
            type="button"
            onClick={downloadCsvReport}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#166534] text-white text-sm font-semibold hover:bg-[#14532D] inline-flex items-center gap-2 self-start sm:self-auto"
          >
            <Download className="w-4 h-4" />
            Export Farm Plots CSV
          </button>
        </div>

        <section className="bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-3 shadow-xs">
          <h3 className="font-display text-lg font-bold text-[#17211A]">
            Admin Audit Logs (`admin_logs`)
          </h3>
          {adminLogs.length === 0 ? (
            <EmptyState
              title="No audit events logged yet"
              description="Role changes, crop catalog updates, and advisory broadcasts will be logged here."
            />
          ) : (
            <div className="divide-y divide-[#E9EFE6] text-xs">
              {adminLogs.slice(0, 20).map((log) => (
                <div key={log.id} className="py-3 flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#14532D]">
                      {log.action} · {log.target}
                    </p>
                    <p className="text-[#526157] mt-0.5">
                      {log.actorEmail} — {log.details}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-[#526157] shrink-0">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  // --- Admin View 4: Database Schema & Deployment ---
  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#17211A]">
          Database Schema, Security &amp; Render Deployment
        </h2>
        <p className="text-sm text-[#526157] mt-1">
          Complete Firestore collection architecture and production environment guide.
        </p>
      </div>

      <section className="bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-4 shadow-xs">
        <div className="flex items-center gap-2">
          <Database className="w-5 h-5 text-[#166534]" aria-hidden="true" />
          <h3 className="font-display text-lg font-bold text-[#17211A]">
            Firestore Collections (`firebase-blueprint.json`)
          </h3>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          {[
            '/users/{userId}',
            '/farms/{farmId}',
            '/crops/{cropId}',
            '/crop_recommendations/{recordId}',
            '/disease_detections/{recordId}',
            '/yield_predictions/{recordId}',
            '/weather_records/{recordId}',
            '/farming_activities/{activityId}',
            '/conversations/{messageId}',
            '/notifications/{notificationId}',
            '/admin_logs/{logId}',
          ].map((col) => (
            <div key={col} className="rounded-2xl border border-[#D7E2D2] bg-[#F8FAF7] p-3.5">
              <p className="font-mono font-semibold text-[#14532D]">{col}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid lg:grid-cols-2 gap-6">
        <section className="bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-3 shadow-xs">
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

        <section className="bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-3 shadow-xs">
          <h3 className="font-display text-lg font-bold text-[#17211A] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#F59E0B]" aria-hidden="true" />
            Render Production Verification
          </h3>
          <ol className="space-y-2 text-xs text-[#17211A] leading-relaxed list-decimal pl-4">
            <li>Build command: <code className="font-mono">npm install &amp;&amp; npm run build</code></li>
            <li>Start command: <code className="font-mono">npm start</code></li>
            <li>Health check path: <code className="font-mono">/api/health</code></li>
            <li>Deploy rules via <code className="font-mono">firebase deploy --only firestore:rules</code></li>
          </ol>
        </section>
      </div>
    </div>
  );
}
