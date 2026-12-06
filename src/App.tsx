import React, { Suspense, lazy } from 'react';
import { MailCheck, RefreshCw } from 'lucide-react';
import { AgriProvider, useAgri } from './context/AgriContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SignInScreen } from './components/SignInScreen';
import { AppShell } from './components/AppShell';
import { ErrorAlert, SkeletonRows } from './components/SourceNotice';

const FarmerOverview = lazy(() =>
  import('./components/FarmerOverview').then((m) => ({ default: m.FarmerOverview }))
);
const CropRecommendationModule = lazy(() =>
  import('./components/modules/CropRecommendationModule').then((m) => ({
    default: m.CropRecommendationModule,
  }))
);
const DiseaseDetectionModule = lazy(() =>
  import('./components/modules/DiseaseDetectionModule').then((m) => ({
    default: m.DiseaseDetectionModule,
  }))
);
const YieldPredictionModule = lazy(() =>
  import('./components/modules/YieldPredictionModule').then((m) => ({
    default: m.YieldPredictionModule,
  }))
);
const WeatherForecastModule = lazy(() =>
  import('./components/modules/WeatherForecastModule').then((m) => ({
    default: m.WeatherForecastModule,
  }))
);
const AgriBotModule = lazy(() =>
  import('./components/modules/AgriBotModule').then((m) => ({ default: m.AgriBotModule }))
);
const FarmManagementModule = lazy(() =>
  import('./components/modules/FarmManagementModule').then((m) => ({
    default: m.FarmManagementModule,
  }))
);
const DecisionEngineModule = lazy(() =>
  import('./components/modules/DecisionEngineModule').then((m) => ({
    default: m.DecisionEngineModule,
  }))
);
const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);

function ModuleFallback() {
  return (
    <div className="space-y-4">
      <div className="h-8 w-56 rounded-xl bg-[#E9EFE6] animate-pulse" />
      <SkeletonRows count={3} />
    </div>
  );
}

function EmailVerificationGate() {
  const {
    user,
    authError,
    authNotice,
    resendVerificationEmail,
    refreshEmailVerification,
    logout,
  } = useAgri();

  return (
    <div className="min-h-screen bg-[#F8FAF7] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-[#D7E2D2] rounded-3xl p-6 sm:p-8 space-y-5 text-center shadow-xs">
        <div className="w-12 h-12 rounded-2xl bg-[#DCFCE7] text-[#166534] flex items-center justify-center mx-auto">
          <MailCheck className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h1 className="font-display text-xl font-bold text-[#17211A]">Verify your email address</h1>
          <p className="text-sm text-[#526157] leading-relaxed">
            We sent a verification link to <strong className="text-[#17211A]">{user?.email}</strong>.
            Open the link in your inbox, then tap the button below to activate your AgriSmart workspace.
          </p>
        </div>

        {authError && <ErrorAlert message={authError} />}
        {authNotice && (
          <p className="text-xs text-[#14532D] bg-[#DCFCE7] rounded-xl px-3 py-2">{authNotice}</p>
        )}

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => void refreshEmailVerification()}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#166534] text-white text-sm font-semibold hover:bg-[#14532D] inline-flex items-center justify-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            I&apos;ve Verified — Continue
          </button>
          <button
            type="button"
            onClick={() => void resendVerificationEmail()}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[#D7E2D2] text-sm font-semibold text-[#17211A] hover:border-[#166534]"
          >
            Resend Verification Email
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full min-h-[40px] text-xs font-semibold text-[#526157] hover:text-[#17211A]"
          >
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}

function AgriRouter() {
  const { authReady, user, emailVerified, isAdmin, isExpert, activeTab } = useAgri();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8FAF7] flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <p className="font-display text-xl font-bold text-[#14532D]">AgriSmart</p>
          <p className="text-xs text-[#526157]">Smart Farming. Better Decisions. Stronger Futures.</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <SignInScreen />;
  }

  if (!emailVerified) {
    return <EmailVerificationGate />;
  }

  const renderContent = () => {
    switch (activeTab) {
      case 'overview':
        return <FarmerOverview />;
      case 'crop':
        return <CropRecommendationModule />;
      case 'disease':
        return <DiseaseDetectionModule />;
      case 'yield':
        return <YieldPredictionModule />;
      case 'weather':
        return <WeatherForecastModule />;
      case 'agribot':
        return <AgriBotModule />;
      case 'decision':
        return <DecisionEngineModule />;
      case 'farms':
        return <FarmManagementModule />;
      case 'expert-crops':
      case 'expert-advisories':
        return isExpert || isAdmin ? <AdminDashboard /> : <FarmerOverview />;
      case 'admin-overview':
      case 'admin-farmers':
      case 'admin-crops':
      case 'admin-advisories':
      case 'admin-reports':
      case 'admin-setup':
        return isAdmin ? <AdminDashboard /> : <FarmerOverview />;
      default:
        return <FarmerOverview />;
    }
  };

  return (
    <AppShell>
      <Suspense fallback={<ModuleFallback />}>{renderContent()}</Suspense>
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AgriProvider>
        <AgriRouter />
      </AgriProvider>
    </ErrorBoundary>
  );
}
