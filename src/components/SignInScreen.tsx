import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  CloudSun,
  Eye,
  EyeOff,
  Leaf,
  Lock,
  Mail,
  ShieldCheck,
  Sprout,
  User,
} from 'lucide-react';
import { useAgri } from '../context/AgriContext';
import { getDistrictsForState, INDIAN_STATES_AND_DISTRICTS } from '../data/indianLocations';
import { ErrorAlert } from './SourceNotice';

type AuthMode = 'login' | 'register' | 'reset';

export function SignInScreen() {
  const {
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    sendPasswordReset,
    clearAuthMessages,
    firebaseAvailable,
    authError,
    authNotice,
    systemStatus,
  } = useAgri();

  const [mode, setMode] = useState<AuthMode>('login');
  const [signingIn, setSigningIn] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [roleChoice, setRoleChoice] = useState<'farmer' | 'expert'>('farmer');
  const [stateName, setStateName] = useState('Gujarat');
  const [district, setDistrict] = useState('Anand');
  const [localError, setLocalError] = useState<string | null>(null);

  const districts = getDistrictsForState(stateName);

  const handleGoogle = async () => {
    setLocalError(null);
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } finally {
      setSigningIn(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLocalError(null);

    const domEmail = (e.currentTarget.elements.namedItem('email') as HTMLInputElement | null)?.value || '';
    const domPassword = (e.currentTarget.elements.namedItem('password') as HTMLInputElement | null)?.value || '';
    const resolvedEmail = (email || domEmail).trim();
    const resolvedPassword = password || domPassword;

    if (!resolvedEmail || !resolvedEmail.includes('@')) {
      setLocalError('Please enter a valid email address.');
      return;
    }

    if (mode === 'reset') {
      setSigningIn(true);
      try {
        await sendPasswordReset(resolvedEmail);
      } finally {
        setSigningIn(false);
      }
      return;
    }

    if (resolvedPassword.length < 6) {
      setLocalError('Password must be at least 6 characters.');
      return;
    }

    if (mode === 'register') {
      if (displayName.trim().length < 2) {
        setLocalError('Please enter your full name.');
        return;
      }
      if (confirmPassword !== resolvedPassword) {
        setLocalError('Passwords do not match. Please re-enter the same password.');
        return;
      }
    }

    setSigningIn(true);
    try {
      if (mode === 'login') {
        await signInWithEmail(resolvedEmail, resolvedPassword);
      } else {
        await registerWithEmail({
          displayName,
          email: resolvedEmail,
          password: resolvedPassword,
          role: roleChoice,
          state: stateName,
          district,
        });
      }
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAF7] flex flex-col">
      <header className="w-full border-b border-[#D7E2D2] bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-[#166534] text-white flex items-center justify-center">
              <Sprout className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <span className="font-display text-xl font-bold tracking-tight text-[#14532D] block leading-none">
                AgriSmart
              </span>
              <span className="text-[11px] text-[#526157] hidden sm:block">
                Smart Farming. Better Decisions. Stronger Futures.
              </span>
            </div>
          </div>
          <div className="hidden md:flex items-center gap-4 text-xs text-[#526157]">
            <span>Indian States &amp; Districts</span>
            <span aria-hidden="true">·</span>
            <span>Kharif / Rabi / Zaid</span>
            <span aria-hidden="true">·</span>
            <span>English / हिंदी / ગુજરાતી</span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 grid lg:grid-cols-12 gap-8 items-stretch">
        {/* Left Hero */}
        <section className="lg:col-span-6 flex flex-col justify-between bg-white border border-[#D7E2D2] rounded-3xl overflow-hidden shadow-xs">
          <div className="p-6 sm:p-8 space-y-6">
            <p className="text-xs font-semibold text-[#166534] uppercase tracking-wide">
              Smart Farming. Better Decisions. Stronger Futures.
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold leading-[1.12] tracking-tight text-[#17211A]">
              AI-assisted decisions for every acre you farm.
            </h1>
            <p className="text-sm sm:text-base text-[#526157] leading-relaxed">
              Plan Kharif, Rabi, and Zaid crops from soil NPK values, inspect plant leaves with
              AI vision, predict harvest yields in quintals &amp; INR, and track live Open-Meteo
              weather alerts in simple language.
            </p>

            <div className="grid sm:grid-cols-3 gap-3.5 pt-2">
              <div className="p-4 rounded-2xl bg-[#F8FAF7] border border-[#D7E2D2]">
                <Sprout className="w-5 h-5 text-[#166534] mb-2" aria-hidden="true" />
                <h2 className="text-sm font-bold text-[#17211A]">Crop &amp; Yield</h2>
                <p className="text-xs text-[#526157] mt-1 leading-relaxed">
                  Soil pH, NPK, and seasonal plans in quintals/acre.
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-[#F8FAF7] border border-[#D7E2D2]">
                <Leaf className="w-5 h-5 text-[#166534] mb-2" aria-hidden="true" />
                <h2 className="text-sm font-bold text-[#17211A]">Leaf Scan</h2>
                <p className="text-xs text-[#526157] mt-1 leading-relaxed">
                  Upload or capture leaf photos with honest confidence reporting.
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-[#F8FAF7] border border-[#D7E2D2]">
                <CloudSun className="w-5 h-5 text-[#166534] mb-2" aria-hidden="true" />
                <h2 className="text-sm font-bold text-[#17211A]">Live Weather</h2>
                <p className="text-xs text-[#526157] mt-1 leading-relaxed">
                  Real Open-Meteo forecasts with spraying &amp; irrigation alerts.
                </p>
              </div>
            </div>
          </div>

          <div className="relative h-40 w-full bg-[#DCFCE7] border-t border-[#D7E2D2] overflow-hidden">
            <svg
              viewBox="0 0 800 200"
              preserveAspectRatio="xMidYMax slice"
              className="w-full h-full"
              role="img"
              aria-label="Illustration of green terraced farmland fields"
            >
              <rect width="800" height="200" fill="#F8FAF7" />
              <circle cx="680" cy="48" r="24" fill="#F59E0B" opacity="0.7" />
              <path d="M0 125 Q200 78 420 110 T800 96 L800 200 L0 200 Z" fill="#86EFAC" opacity="0.55" />
              <path d="M0 144 Q240 102 500 138 T800 122 L800 200 L0 200 Z" fill="#22C55E" opacity="0.55" />
              <path d="M0 166 Q280 134 540 168 T800 152 L800 200 L0 200 Z" fill="#166534" />
            </svg>
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#14532D]/90 via-[#14532D]/50 to-transparent pt-6 pb-3 px-6 flex flex-wrap items-center justify-between gap-2 text-xs text-white">
              <span className="font-medium">Farmer · Agricultural Expert · Administrator</span>
              <span className="font-mono tabular-nums">
                {systemStatus?.ollamaConfigured
                  ? `Ollama Live (${systemStatus.textModel})`
                  : 'Ollama: Rule-Baseline Mode'}
              </span>
            </div>
          </div>
        </section>

        {/* Right Full Auth Card (Login / Register / Forgot Password + Google) */}
        <section className="lg:col-span-6 bg-white border border-[#D7E2D2] rounded-3xl p-6 sm:p-8 flex flex-col justify-between space-y-5 shadow-xs">
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-bold text-[#17211A]">
                {mode === 'login'
                  ? 'Sign in to AgriSmart'
                  : mode === 'register'
                    ? 'Create AgriSmart Account'
                    : 'Reset Password'}
              </h2>
            </div>

            {/* Mode Switcher Tabs */}
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#E9EFE6]">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setLocalError(null);
                  clearAuthMessages();
                }}
                className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
                  mode === 'login' ? 'bg-white text-[#14532D] shadow-xs' : 'text-[#526157]'
                }`}
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setLocalError(null);
                  clearAuthMessages();
                }}
                className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
                  mode === 'register' ? 'bg-white text-[#14532D] shadow-xs' : 'text-[#526157]'
                }`}
              >
                Register
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('reset');
                  setLocalError(null);
                  clearAuthMessages();
                }}
                className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
                  mode === 'reset' ? 'bg-white text-[#14532D] shadow-xs' : 'text-[#526157]'
                }`}
              >
                Forgot Password
              </button>
            </div>

            {(localError || authError) && (
              <div className="space-y-2">
                <ErrorAlert message={localError || authError || ''} />
                {mode === 'register' && (authError || '').includes('already exists') && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('login');
                        setLocalError(null);
                      }}
                      className="text-xs font-semibold text-[#166534] underline underline-offset-2 hover:text-[#14532D]"
                    >
                      Switch to Login →
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('reset');
                        setLocalError(null);
                      }}
                      className="text-xs font-semibold text-[#526157] underline underline-offset-2 hover:text-[#17211A]"
                    >
                      Forgot Password?
                    </button>
                  </div>
                )}
              </div>
            )}

            {authNotice && (
              <div className="rounded-xl border border-[#86EFAC] bg-[#DCFCE7] px-4 py-3 text-xs text-[#14532D] flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{authNotice}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
              {mode === 'register' && (
                <>
                  <div>
                    <label htmlFor="auth-name" className="block text-xs font-semibold text-[#17211A] mb-1">
                      Full Name
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-[#526157] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="auth-name"
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="e.g. Rameshbhai Patel"
                        className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-[#D7E2D2] text-sm focus:outline-none focus:border-[#166534]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label htmlFor="auth-role" className="block text-xs font-semibold text-[#17211A] mb-1">
                        Role
                      </label>
                      <select
                        id="auth-role"
                        value={roleChoice}
                        onChange={(e) => setRoleChoice(e.target.value as 'farmer' | 'expert')}
                        className="w-full min-h-[44px] px-2.5 py-2 leading-normal rounded-xl border border-[#D7E2D2] bg-[#F8FAF7] text-xs font-semibold"
                      >
                        <option value="farmer">Farmer</option>
                        <option value="expert">Agri Expert</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="auth-state" className="block text-xs font-semibold text-[#17211A] mb-1">
                        State
                      </label>
                      <select
                        id="auth-state"
                        value={stateName}
                        onChange={(e) => {
                          setStateName(e.target.value);
                          const d = getDistrictsForState(e.target.value)[0];
                          if (d) setDistrict(d.name);
                        }}
                        className="w-full min-h-[44px] px-2.5 py-2 leading-normal rounded-xl border border-[#D7E2D2] bg-[#F8FAF7] text-xs"
                      >
                        {INDIAN_STATES_AND_DISTRICTS.map((s) => (
                          <option key={s.state} value={s.state}>
                            {s.state}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="auth-district" className="block text-xs font-semibold text-[#17211A] mb-1">
                        District
                      </label>
                      <select
                        id="auth-district"
                        value={district}
                        onChange={(e) => setDistrict(e.target.value)}
                        className="w-full min-h-[44px] px-2.5 py-2 leading-normal rounded-xl border border-[#D7E2D2] bg-[#F8FAF7] text-xs"
                      >
                        {districts.map((d) => (
                          <option key={d.name} value={d.name}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-semibold text-[#17211A] mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#526157] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="farmer@example.com"
                    className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-[#D7E2D2] text-sm focus:outline-none focus:border-[#166534]"
                  />
                </div>
              </div>

              {mode !== 'reset' && (
                <>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label htmlFor="auth-password" className="block text-xs font-semibold text-[#17211A]">
                        Password
                      </label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() => {
                            setMode('reset');
                            setLocalError(null);
                            clearAuthMessages();
                          }}
                          className="text-[11px] font-semibold text-[#166534] hover:underline"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#526157] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="auth-password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="w-full min-h-[44px] pl-9 pr-10 rounded-xl border border-[#D7E2D2] text-sm focus:outline-none focus:border-[#166534]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#526157] hover:text-[#17211A]"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {mode === 'register' && (
                    <div>
                      <label htmlFor="auth-confirm-password" className="block text-xs font-semibold text-[#17211A] mb-1">
                        Confirm Password
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-[#526157] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          id="auth-confirm-password"
                          name="confirmPassword"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter your password"
                          className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-[#D7E2D2] text-sm focus:outline-none focus:border-[#166534]"
                        />
                      </div>
                    </div>
                  )}
                </>
              )}

              <button
                type="submit"
                disabled={signingIn || !firebaseAvailable}
                className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#166534] text-white text-sm font-semibold hover:bg-[#14532D] transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <span>
                  {signingIn
                    ? 'Please wait...'
                    : mode === 'login'
                      ? 'Sign In with Email'
                      : mode === 'register'
                        ? 'Create Account'
                        : 'Send Password Reset Link'}
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>

            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-[#D7E2D2]" />
              <span className="shrink mx-3 text-[11px] text-[#526157] uppercase">or</span>
              <div className="flex-grow border-t border-[#D7E2D2]" />
            </div>

            <button
              type="button"
              onClick={handleGoogle}
              disabled={signingIn || !firebaseAvailable}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl border border-[#D7E2D2] bg-[#F8FAF7] text-[#17211A] text-sm font-semibold hover:border-[#166534] transition-colors flex items-center justify-center gap-2.5 disabled:opacity-50"
            >
              <ShieldCheck className="w-4 h-4 text-[#166534]" aria-hidden="true" />
              <span>Continue with Google (Firebase Cloud)</span>
            </button>
          </div>

          <p className="pt-3 border-t border-[#D7E2D2] text-xs text-[#526157] leading-relaxed">
            Secured by Firebase Authentication &amp; Cloud Firestore. Administrator privileges are
            strictly verified and cannot be self-assigned during registration.
          </p>
        </section>
      </main>
    </div>
  );
}
