import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CloudSun,
  Compass,
  Database,
  FileSpreadsheet,
  Globe,
  Grid,
  Home,
  Leaf,
  LogOut,
  MailCheck,
  MapPin,
  Megaphone,
  MessageSquare,
  Shield,
  Sprout,
  Tractor,
  Users,
  X,
} from 'lucide-react';
import { useAgri } from '../context/AgriContext';
import type { UiLanguage } from '../i18n/translations';
import type { AdminNavTab, AppNavTab, ExpertNavTab, FarmerNavTab } from '../types/agrismart';

interface NavItem {
  id: AppNavTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const EXPERT_NAV: NavItem[] = [
  { id: 'expert-crops', label: 'Crop Data Catalog', shortLabel: 'Crops', icon: Database },
  { id: 'expert-advisories', label: 'Regional Advisories', shortLabel: 'Alerts', icon: Megaphone },
];

const ADMIN_NAV: NavItem[] = [
  { id: 'admin-overview', label: 'Admin Console', shortLabel: 'Console', icon: Shield },
  { id: 'admin-farmers', label: 'Farmers & Roles', shortLabel: 'Farmers', icon: Users },
  { id: 'admin-crops', label: 'Crop Data Catalog', shortLabel: 'Crops', icon: Database },
  { id: 'admin-advisories', label: 'Notifications & Alerts', shortLabel: 'Alerts', icon: Megaphone },
  { id: 'admin-reports', label: 'Reports & Export', shortLabel: 'Reports', icon: FileSpreadsheet },
  { id: 'admin-setup', label: 'Schema & Setup', shortLabel: 'Setup', icon: BookOpen },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    user,
    emailVerified,
    resendVerificationEmail,
    refreshEmailVerification,
    authNotice,
    isAdmin,
    isExpert,
    activeTab,
    setActiveTab,
    uiLanguage,
    setUiLanguage,
    t,
    farms,
    activeFarm,
    setActiveFarmId,
    logout,
  } = useAgri();

  const [moreOpen, setMoreOpen] = useState(false);

  if (!user) return null;

  const FARMER_NAV: NavItem[] = [
    { id: 'overview', label: t.nav.overview, shortLabel: 'Home', icon: Home },
    { id: 'crop', label: t.nav.crop, shortLabel: 'Crops', icon: Sprout },
    { id: 'disease', label: t.nav.disease, shortLabel: 'Scan', icon: Leaf },
    { id: 'yield', label: t.nav.yield, shortLabel: 'Yield', icon: BarChart3 },
    { id: 'weather', label: t.nav.weather, shortLabel: 'Weather', icon: CloudSun },
    { id: 'agribot', label: t.nav.agribot, shortLabel: 'AgriBot', icon: MessageSquare },
    { id: 'decision', label: t.nav.decision, shortLabel: 'Plan', icon: Compass },
    { id: 'farms', label: t.nav.farms, shortLabel: 'Farms', icon: Tractor },
  ];

  const isAdminView = isAdmin && activeTab.startsWith('admin-');
  const isExpertView = (isExpert || isAdmin) && activeTab.startsWith('expert-');
  const activeNavList = isAdminView ? ADMIN_NAV : isExpertView ? EXPERT_NAV : FARMER_NAV;

  const navTitle =
    [...FARMER_NAV, ...EXPERT_NAV, ...ADMIN_NAV].find((item) => item.id === activeTab)?.label ||
    'AgriSmart';

  const handleNavigate = (tab: AppNavTab) => {
    setActiveTab(tab);
    setMoreOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const mobilePrimaryTabs: NavItem[] = isAdminView
    ? ADMIN_NAV.slice(0, 4)
    : isExpertView
      ? [...EXPERT_NAV, FARMER_NAV[0], FARMER_NAV[1]]
      : [FARMER_NAV[0], FARMER_NAV[1], FARMER_NAV[4], FARMER_NAV[5]];

  return (
    <div className="min-h-screen bg-[#F8FAF7] text-[#17211A] flex flex-col lg:flex-row">
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[260px] lg:fixed lg:inset-y-0 bg-white border-r border-[#D7E2D2] z-30">
        <div className="h-16 px-5 border-b border-[#D7E2D2] flex items-center justify-between">
          <button
            type="button"
            onClick={() =>
              handleNavigate(
                isAdmin ? 'admin-overview' : isExpert ? 'expert-crops' : 'overview'
              )
            }
            className="font-display text-xl font-bold tracking-tight text-[#14532D] flex items-center gap-2 whitespace-nowrap"
          >
            <span className="w-7 h-7 rounded-lg bg-[#166534] text-white flex items-center justify-center">
              <Sprout className="w-4 h-4" aria-hidden="true" />
            </span>
            AgriSmart
          </button>
          <span className="text-[11px] font-mono text-[#166534] bg-[#DCFCE7] px-2 py-0.5 rounded-full font-semibold">
            IN
          </span>
        </div>

        {/* Workspace Switcher for Admin & Agricultural Expert */}
        {(isAdmin || isExpert) && (
          <div className="px-4 pt-4">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#E9EFE6]">
              <button
                type="button"
                onClick={() => handleNavigate('overview')}
                className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  !isAdminView && !isExpertView
                    ? 'bg-white text-[#14532D] shadow-xs'
                    : 'text-[#526157] hover:text-[#17211A]'
                }`}
              >
                Farmer View
              </button>
              <button
                type="button"
                onClick={() => handleNavigate(isAdmin ? 'admin-overview' : 'expert-crops')}
                className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  isAdminView || isExpertView
                    ? 'bg-white text-[#14532D] shadow-xs'
                    : 'text-[#526157] hover:text-[#17211A]'
                }`}
              >
                {isAdmin ? 'Admin View' : 'Expert View'}
              </button>
            </div>
          </div>
        )}

        <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {activeNavList.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium flex items-center gap-3 transition-colors text-left ${
                  active
                    ? 'bg-[#DCFCE7] text-[#14532D] font-semibold'
                    : 'text-[#526157] hover:bg-[#F8FAF7] hover:text-[#17211A]'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#D7E2D2] space-y-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#17211A] truncate">{user.displayName}</p>
            <p className="text-xs text-[#526157] truncate capitalize">
              {user.role === 'admin'
                ? 'Administrator'
                : user.role === 'expert'
                  ? 'Agricultural Expert'
                  : 'Farmer'}{' '}
              · {user.district}, {user.state}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[#D7E2D2] bg-white hover:bg-[#F8FAF7] text-xs font-semibold text-[#526157] hover:text-[#17211A] flex items-center justify-center gap-2 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            {t.nav.signOut}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col lg:pl-[260px] min-w-0">
        <header className="sticky top-0 z-20 h-[52px] lg:h-16 bg-white/95 backdrop-blur-sm border-b border-[#D7E2D2] px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="lg:hidden font-display font-bold text-base text-[#14532D] whitespace-nowrap shrink-0">
              AgriSmart
            </span>
            <span className="lg:hidden text-[#C7D3C0] shrink-0" aria-hidden="true">
              /
            </span>
            <h1 className="font-display text-sm sm:text-base lg:text-lg font-bold text-[#17211A] truncate">
              {navTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {!isAdminView && !isExpertView && (
              <div className="flex items-center gap-1 rounded-xl border border-[#D7E2D2] bg-[#F8FAF7] px-2 py-1">
                <Globe className="w-3.5 h-3.5 text-[#166534] shrink-0" aria-hidden="true" />
                <label htmlFor="ui-lang-select" className="sr-only">
                  Interface language
                </label>
                <select
                  id="ui-lang-select"
                  value={uiLanguage}
                  onChange={(e) => setUiLanguage(e.target.value as UiLanguage)}
                  className="bg-transparent text-xs font-semibold text-[#17211A] focus:outline-none cursor-pointer"
                >
                  <option value="English">EN</option>
                  <option value="Hindi">हिंदी</option>
                  <option value="Gujarati">ગુજરાતી</option>
                </select>
              </div>
            )}

            {!isAdminView && !isExpertView && farms.length > 0 && (
              <div className="hidden lg:flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#166534] shrink-0" aria-hidden="true" />
                <label htmlFor="global-farm-select" className="sr-only">
                  Select active farm plot
                </label>
                <select
                  id="global-farm-select"
                  value={activeFarm?.id || ''}
                  onChange={(e) => setActiveFarmId(e.target.value)}
                  className="min-h-[38px] max-w-[260px] px-3 py-1.5 rounded-xl border border-[#D7E2D2] bg-[#F8FAF7] text-sm font-medium text-[#17211A] focus:outline-none focus:border-[#166534]"
                >
                  {farms.map((farm) => (
                    <option key={farm.id} value={farm.id}>
                      {farm.name} ({farm.areaAcres} ac)
                    </option>
                  ))}
                </select>
              </div>
            )}

            {(isAdmin || isExpert) && (
              <button
                type="button"
                onClick={() =>
                  handleNavigate(
                    isAdminView || isExpertView
                      ? 'overview'
                      : isAdmin
                        ? 'admin-overview'
                        : 'expert-crops'
                  )
                }
                className="lg:hidden min-h-[36px] px-3 py-1.5 rounded-xl border border-[#D7E2D2] bg-[#F8FAF7] text-xs font-semibold text-[#14532D] whitespace-nowrap shrink-0"
              >
                {isAdminView || isExpertView ? 'Farmer View' : isAdmin ? 'Admin View' : 'Expert View'}
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-7 pb-24 lg:pb-10">
          {!emailVerified && (
            <div className="mb-4 rounded-2xl border border-[#F59E0B]/40 bg-[#FFFBEB] px-4 py-3 text-xs text-[#78350F] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MailCheck className="w-4 h-4 shrink-0 text-[#B45309]" aria-hidden="true" />
                <span>
                  Verification link sent to <strong>{user.email}</strong>. Verify your email anytime to unlock Admin/Expert tools.
                  {authNotice ? ` (${authNotice})` : ''}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void resendVerificationEmail()}
                  className="px-2.5 py-1 rounded-lg border border-[#F59E0B]/50 bg-white font-semibold hover:bg-[#FEF3C7]"
                >
                  Resend Link
                </button>
                <button
                  type="button"
                  onClick={() => void refreshEmailVerification()}
                  className="px-2.5 py-1 rounded-lg bg-[#166534] text-white font-semibold hover:bg-[#14532D]"
                >
                  I&apos;ve Verified
                </button>
              </div>
            </div>
          )}
          {!isAdminView && !isExpertView && farms.length > 0 && (
            <div className="lg:hidden mb-4 flex items-center gap-2 bg-white border border-[#D7E2D2] rounded-2xl px-3.5 py-2">
              <MapPin className="w-4 h-4 text-[#166534] shrink-0" aria-hidden="true" />
              <label htmlFor="mobile-farm-select" className="text-xs font-medium text-[#526157] whitespace-nowrap">
                Plot:
              </label>
              <select
                id="mobile-farm-select"
                value={activeFarm?.id || ''}
                onChange={(e) => setActiveFarmId(e.target.value)}
                className="flex-1 min-w-0 min-h-[36px] bg-transparent text-sm font-semibold text-[#17211A] focus:outline-none truncate"
              >
                {farms.map((farm) => (
                  <option key={farm.id} value={farm.id}>
                    {farm.name} ({farm.areaAcres} ac)
                  </option>
                ))}
              </select>
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-[60px] bg-white/95 backdrop-blur-md border-t border-[#D7E2D2] grid grid-cols-5 items-center px-1"
      >
        {mobilePrimaryTabs.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
                active ? 'text-[#166534] font-semibold' : 'text-[#526157]'
              }`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span className="text-[10px] leading-none whitespace-nowrap">{item.shortLabel}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          aria-expanded={moreOpen}
          className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
            moreOpen ? 'text-[#166534] font-semibold' : 'text-[#526157]'
          }`}
        >
          <Grid className="w-5 h-5" aria-hidden="true" />
          <span className="text-[10px] leading-none whitespace-nowrap">Tools</span>
        </button>
      </nav>

      {/* Mobile Bottom Sheet */}
      {moreOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/45 backdrop-blur-[2px]">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="All AgriSmart Tools"
            className="bg-white rounded-t-3xl border-t border-[#D7E2D2] p-5 space-y-4 max-h-[82vh] overflow-y-auto"
          >
            <div className="w-10 h-1.5 rounded-full bg-[#D7E2D2] mx-auto" />
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-[#17211A]">All AgriSmart Tools</h2>
                <p className="text-xs text-[#526157]">
                  {user.displayName} · Firebase Cloud
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close tools menu"
                className="min-h-[44px] min-w-[44px] rounded-xl border border-[#D7E2D2] flex items-center justify-center text-[#526157]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {activeNavList.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`min-h-[52px] px-3.5 py-3 rounded-2xl border text-left flex items-center gap-2.5 text-sm font-medium ${
                      active
                        ? 'border-[#166534] bg-[#DCFCE7] text-[#14532D] font-semibold'
                        : 'border-[#D7E2D2] bg-[#F8FAF7] text-[#17211A]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-[#D7E2D2] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  void logout();
                }}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[#D7E2D2] text-sm font-semibold text-[#526157] flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                {t.nav.signOut}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export type { FarmerNavTab, ExpertNavTab, AdminNavTab };
