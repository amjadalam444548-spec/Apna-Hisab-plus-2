import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Coins,
  ExternalLink,
  KeyRound,
  Loader2,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';
import { AppStrings } from '../i18n/appStrings';
import {
  registerEmailAccount,
  verifyEmailAccount,
} from '../store/storage';
import {
  EMAIL_THROTTLE_STORAGE_KEY,
  formatCooldownDuration,
  getPinThrottleStatus,
  PinThrottleStatus,
} from '../utils/pinThrottle';
import { OnboardingStep } from '../types/apna';
import {
  detectDefaultCountryCode,
  formatCurrency,
  formatSignedCurrency,
  getCountryOption,
  getCurrencyCodeForCountry,
  getCurrencyOption,
} from '../utils/currency';
import { GoogleSignInSuccess, signInWithGoogleOfficial } from '../utils/googleAuth';
import { ApnaLogo, ApnaLogoMark } from './ApnaLogo';
import { CountrySelectorDropdown } from './CountryCurrencyPickers';

interface BrandSplashScreenProps {
  onContinue: () => void;
  durationMs?: number;
  subtitle?: string;
  stageLabel?: string;
}

/**
 * Original Logo Splash Screen:
 * - Returning Users: 4 seconds exact (4000ms), then automatically navigates to Home.
 * - First-Time Stage 2: Premium Splash Screen with progress indicator.
 * Preserves the exact original ApnaLogoMark (Green & White Shield with House + Leaves).
 */
export const BrandSplashScreen: React.FC<BrandSplashScreenProps> = ({
  onContinue,
  durationMs = 4000,
  subtitle = 'Personal Savings & Business Ledger',
  stageLabel,
}) => {
  const [isFadingOut, setIsFadingOut] = useState(false);

  useEffect(() => {
    const fadeDelay = Math.max(0, durationMs - 300);
    const fadeTimer = window.setTimeout(() => {
      setIsFadingOut(true);
    }, fadeDelay);
    const timer = window.setTimeout(() => {
      onContinue();
    }, durationMs);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(timer);
    };
  }, [durationMs, onContinue]);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-between overflow-hidden bg-gradient-to-br from-[#064E3B] via-[#0B7A43] to-[#086236] px-6 py-10 text-white transition-opacity duration-300 ${
        isFadingOut ? 'opacity-0' : 'opacity-100'
      }`}
      role="status"
      aria-label="Apna Hisab Plus"
    >
      {/* Subtle architectural ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-[#16A34A]/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-[#FF8C42]/15 blur-3xl"
      />

      <div className="relative z-10 flex w-full max-w-md items-center justify-end">
        {stageLabel && (
          <span className="tabular-nums text-[11px] font-bold tracking-wider text-emerald-100/90">
            {stageLabel}
          </span>
        )}
      </div>

      <div className="apna-splash-entrance relative z-10 flex max-w-xs flex-col items-center text-center">
        <div className="rounded-3xl bg-white/10 p-2.5 shadow-2xl shadow-emerald-950/40 ring-1 ring-white/25 backdrop-blur-xs">
          <ApnaLogoMark sizeClass="h-20 w-20 sm:h-24 sm:w-24" />
        </div>

        <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          Apna Hisab Plus
        </h1>
        <p className="mt-1.5 text-sm font-bold tracking-wide text-emerald-100">
          Apna Paisa, Apni Bachat
        </p>
        <p className="mt-2 text-xs font-medium text-emerald-200/90">
          {subtitle}
        </p>

        <div
          role="progressbar"
          aria-label="Loading Apna Hisab Plus"
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-7 h-1.5 w-44 overflow-hidden rounded-full bg-white/20"
        >
          <div className="apna-splash-progress h-full w-full rounded-full bg-gradient-to-r from-[#FF8C42] via-[#FFB37B] to-white" />
        </div>
      </div>

      <p className="relative z-10 text-[11px] font-semibold tracking-widest text-emerald-200/75 uppercase">
        Apna Hisab Plus
      </p>
    </div>
  );
};

interface OnboardingFlowProps {
  initialStep: OnboardingStep;
  initialCountryCode?: string;
  initialCurrencyCode?: string;
  initialCurrencyManuallySelected?: boolean;
  profileEmailHint?: string;
  privacyAgreed: boolean;
  isRelogin?: boolean;
  strings: AppStrings;
  onAgreePrivacy: () => void;
  onViewPrivacyPolicy: () => void;
  onGoogleAuthSuccess: (auth: GoogleSignInSuccess) => void;
  onEmailAuthSuccess: (auth: { email: string; displayName: string }) => void;
  onContinueOfflineAuth: () => void;
  onCompleteOnboarding: (payload: {
    countryCode: string;
    currencyCode: string;
    currencyManuallySelected: boolean;
  }) => void;
}

const ONBOARDING_STAGE_NUMBER: Record<OnboardingStep, number> = {
  brand_intro: 1,
  splash: 2,
  welcome: 3,
  login: 3,
  country: 4,
  currency: 4,
};

/**
 * Official 4-color Google "G" Identity Emblem (SVG).
 */
const GoogleGIcon: React.FC = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.24 0-5.99-2.19-6.97-5.14H1.02v3.14C3.05 21.2 7.24 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.03 14.03c-.25-.74-.39-1.54-.39-2.36 0-.82.14-1.62.39-2.36V6.17H1.02A11.98 11.98 0 0 0 0 11.67c0 1.94.46 3.77 1.02 5.5l4.01-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.24 0 3.05 2.8 1.02 6.83l4.01 3.14c.98-2.95 3.73-5.22 6.97-5.22Z"
    />
  </svg>
);

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  initialStep,
  initialCountryCode,
  initialCurrencyCode,
  profileEmailHint,
  isRelogin = false,
  strings,
  onAgreePrivacy,
  onViewPrivacyPolicy,
  onGoogleAuthSuccess,
  onEmailAuthSuccess,
  onContinueOfflineAuth,
  onCompleteOnboarding,
}) => {
  const normalizedInitialStep: OnboardingStep =
    initialStep === 'welcome' ? 'login' : initialStep;

  const [step, setStep] = useState<OnboardingStep>(normalizedInitialStep);
  const [authTab, setAuthTab] = useState<'google' | 'email'>('google');
  const [emailMode, setEmailMode] = useState<'signin' | 'signup'>('signin');
  const [emailName, setEmailName] = useState('');
  const [emailInput, setEmailInput] = useState(() =>
    profileEmailHint && !profileEmailHint.endsWith('.local') ? profileEmailHint : ''
  );
  const [emailPassword, setEmailPassword] = useState('');
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailThrottle, setEmailThrottle] = useState<PinThrottleStatus>(() =>
    getPinThrottleStatus(Date.now(), EMAIL_THROTTLE_STORAGE_KEY)
  );

  const [gmailHint, setGmailHint] = useState<string>(() =>
    profileEmailHint && !profileEmailHint.endsWith('.local') ? profileEmailHint : ''
  );
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleError, setGoogleError] = useState<{ title: string; message: string } | null>(null);
  const [selectedCountry, setSelectedCountry] = useState<string>(
    initialCountryCode ? getCountryOption(initialCountryCode).countryCode : detectDefaultCountryCode()
  );
  const [selectedCurrency, setSelectedCurrency] = useState<string>(
    initialCurrencyCode
      ? getCurrencyOption(initialCurrencyCode).currencyCode
      : getCurrencyCodeForCountry(initialCountryCode || detectDefaultCountryCode())
  );

  useEffect(() => {
    setStep(initialStep === 'welcome' ? 'login' : initialStep);
  }, [initialStep]);

  // Stage 1: Original App Icon & Branding automatically advances smoothly to Stage 2
  useEffect(() => {
    if (step !== 'brand_intro') return;
    const timer = window.setTimeout(() => {
      setStep('splash');
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [step]);

  useEffect(() => {
    if (emailThrottle.remainingMs <= 0) return;
    const timer = window.setInterval(() => {
      setEmailThrottle(getPinThrottleStatus(Date.now(), EMAIL_THROTTLE_STORAGE_KEY));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [emailThrottle.remainingMs]);

  const activeCountryOption = getCountryOption(selectedCountry);
  const activeCurrencyOption = getCurrencyOption(
    selectedCurrency || activeCountryOption.currencyCode
  );
  const activeStage = ONBOARDING_STAGE_NUMBER[step];

  const handleGoogleSignIn = async () => {
    if (googleBusy) return;
    const trimmedEmail = gmailHint.trim();
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setGoogleError({
        title: strings.onboardingSignInTitle,
        message: 'Please enter a valid Gmail or Google Workspace address, or leave it blank.',
      });
      return;
    }

    setGoogleError(null);
    setGoogleBusy(true);
    const result = await signInWithGoogleOfficial(trimmedEmail || undefined);
    setGoogleBusy(false);

    if (!result.ok) {
      setGoogleError({
        title: result.notConfigured
          ? strings.onboardingGoogleNotConfiguredTitle
          : strings.onboardingContinueGoogle,
        message: result.notConfigured ? strings.onboardingGoogleNotConfiguredMsg : result.error,
      });
      return;
    }

    onAgreePrivacy();
    onGoogleAuthSuccess(result);
    if (!isRelogin) {
      setStep('country');
    }
  };

  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (emailBusy) return;
    setEmailError(null);
    setEmailBusy(true);

    const res =
      emailMode === 'signup'
        ? await registerEmailAccount({
            email: emailInput,
            password: emailPassword,
            name: emailName,
          })
        : await verifyEmailAccount({
            email: emailInput,
            password: emailPassword,
          });

    setEmailBusy(false);
    setEmailThrottle(getPinThrottleStatus(Date.now(), EMAIL_THROTTLE_STORAGE_KEY));

    if (!res.ok) {
      setEmailError(res.error);
      return;
    }

    setEmailPassword('');
    onAgreePrivacy();
    onEmailAuthSuccess({
      email: res.account.email,
      displayName: res.account.name,
    });
    if (!isRelogin) {
      setStep('country');
    }
  };

  /* ---------------- STAGE 1: ORIGINAL APP ICON & BRANDING ---------------- */
  if (step === 'brand_intro') {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-[#FFF8F0] px-6 py-10 text-zinc-950">
        <div className="flex w-full max-w-md items-center justify-end">
          <span className="tabular-nums text-[11px] font-bold tracking-wider text-zinc-500">
            01/05
          </span>
        </div>

        <div className="apna-splash-entrance flex max-w-xs flex-col items-center text-center">
          <div className="rounded-[28px] border border-emerald-900/10 bg-white p-4 shadow-xl shadow-emerald-950/10">
            <ApnaLogoMark sizeClass="h-24 w-24 sm:h-28 sm:w-28" />
          </div>
          <h1 className="mt-6 text-3xl font-extrabold tracking-tight text-zinc-950">
            Apna Hisab Plus
          </h1>
          <p className="mt-1.5 text-sm font-bold text-[#0B7A43]">
            Apna Paisa, Apni Bachat
          </p>
          <p className="mt-2 text-xs font-medium text-zinc-500">
            {strings.onboardingTrustedSubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setStep('splash')}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#0B7A43] px-6 text-xs font-extrabold text-white shadow-sm hover:brightness-105"
        >
          <span>{strings.onboardingContinueToCurrency}</span>
          <ArrowRight className="h-4 w-4 rtl:rotate-180" />
        </button>
      </div>
    );
  }

  /* ---------------- STAGE 2: PREMIUM SPLASH SCREEN ---------------- */
  if (step === 'splash') {
    return (
      <BrandSplashScreen
        durationMs={2200}
        subtitle={strings.onboardingTrustedSubtitle}
        stageLabel="02/05"
        onContinue={() => setStep('login')}
      />
    );
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-x-hidden bg-gradient-to-b from-[#F4FAF6] via-[#FFF8F0] to-[#FFFDF9] px-4 py-8 text-zinc-950 sm:px-6">
      {/* Soft top emerald wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-gradient-to-b from-[#0B7A43]/[0.06] to-transparent"
      />

      <div className="relative z-10 w-full max-w-md space-y-5">
        {/* FinTech Header & 5-Stage Progress Bar */}
        <header className="flex items-center justify-between gap-4 px-1">
          <ApnaLogo variant="inline" tone="dark" iconSizeClass="h-9 w-9" showSubtitles={false} />

          {!isRelogin && (
            <div className="flex items-center gap-2.5" aria-label={`Step ${activeStage} of 5`}>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((stageIndex) => (
                  <span
                    key={stageIndex}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      stageIndex <= activeStage
                        ? 'w-5 bg-[#0B7A43]'
                        : 'w-2 bg-emerald-900/15'
                    }`}
                  />
                ))}
              </div>
              <span className="tabular-nums text-[11px] font-bold tracking-wider text-zinc-500">
                0{activeStage}/05
              </span>
            </div>
          )}
        </header>

        {/* ---------------- STAGE 3: EXISTING LOGIN SCREEN (Google + Email & Password) ---------------- */}
        {step === 'login' && (
          <section className="apna-screen-fade rounded-[28px] border border-emerald-900/10 bg-white p-6 shadow-xl shadow-emerald-950/5 sm:p-7 space-y-5">
            <div>
              <p className="text-[11px] font-extrabold tracking-widest text-[#0B7A43] uppercase">
                Apna Hisab Plus
              </p>
              <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-zinc-950">
                {strings.onboardingSignInTitle}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                {strings.onboardingSignInSub}
              </p>
            </div>

            {/* Auth Method Selector: Continue with Google | Email & Password */}
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-emerald-900/10 bg-[#FFF8F0] p-1">
              <button
                type="button"
                onClick={() => {
                  setAuthTab('google');
                  setEmailError(null);
                }}
                className={`min-h-[42px] rounded-xl text-xs font-extrabold transition-colors ${
                  authTab === 'google'
                    ? 'bg-white text-[#0B7A43] shadow-2xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                Google Sign-In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab('email');
                  setGoogleError(null);
                }}
                className={`min-h-[42px] rounded-xl text-xs font-extrabold transition-colors ${
                  authTab === 'email'
                    ? 'bg-white text-[#0B7A43] shadow-2xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                Email &amp; Password
              </button>
            </div>

            {authTab === 'google' ? (
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="apna-google-hint"
                    className="mb-1.5 block text-[11px] font-bold tracking-wide text-zinc-600"
                  >
                    Gmail Address (optional hint for Google Sign-In)
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                    <input
                      id="apna-google-hint"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      value={gmailHint}
                      onChange={(e) => {
                        setGmailHint(e.target.value);
                        if (googleError) setGoogleError(null);
                      }}
                      placeholder="name@gmail.com"
                      className="min-h-[46px] w-full rounded-2xl border border-zinc-200 bg-[#FFF8F0]/40 ps-10 pe-3.5 text-sm font-medium text-zinc-900 placeholder:text-zinc-400 focus:border-[#0B7A43] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  disabled={googleBusy}
                  onClick={() => void handleGoogleSignIn()}
                  className="flex min-h-[52px] w-full items-center justify-center gap-3 rounded-2xl border border-zinc-200 bg-white px-4 text-sm font-bold text-zinc-900 shadow-xs transition-colors hover:border-zinc-300 hover:bg-zinc-50 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {googleBusy ? (
                    <Loader2 className="h-5 w-5 animate-spin text-[#0B7A43]" />
                  ) : (
                    <GoogleGIcon />
                  )}
                  <span>{strings.onboardingContinueGoogle}</span>
                </button>

                {googleError && (
                  <div
                    role="alert"
                    aria-live="assertive"
                    className="rounded-2xl border border-amber-200 bg-amber-50/90 p-3.5 text-xs text-amber-950 space-y-1.5"
                  >
                    <div className="flex items-center gap-2 font-extrabold text-amber-900">
                      <AlertCircle className="h-4 w-4 shrink-0 text-amber-700" />
                      <span>{googleError.title}</span>
                    </div>
                    <p className="leading-relaxed text-[11px] text-amber-900">
                      {googleError.message}
                    </p>
                  </div>
                )}

                <div className="space-y-2 pt-0.5">
                  <div className="flex items-start gap-2 text-xs leading-relaxed text-zinc-500">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0B7A43]" />
                    <span>{strings.onboardingGooglePasswordNotice}</span>
                  </div>

                  <a
                    href="https://accounts.google.com/signin/recovery"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-bold text-[#0B7A43] underline underline-offset-4 hover:text-[#064E3B]"
                  >
                    <span>{strings.onboardingForgotGooglePassword}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  </a>
                </div>
              </div>
            ) : (
              <form onSubmit={(e) => void handleEmailAuthSubmit(e)} className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-extrabold text-zinc-800">
                    {emailMode === 'signin' ? 'Sign In with Email' : 'Create Local Account'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEmailMode((m) => (m === 'signin' ? 'signup' : 'signin'));
                      setEmailError(null);
                    }}
                    className="font-bold text-[#0B7A43] hover:underline"
                  >
                    {emailMode === 'signin' ? 'New here? Create Account' : 'Have an account? Sign In'}
                  </button>
                </div>

                {emailMode === 'signup' && (
                  <div className="relative">
                    <User className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                    <input
                      type="text"
                      value={emailName}
                      onChange={(e) => setEmailName(e.target.value)}
                      placeholder="Full Name (e.g. Amjad Alam)"
                      className="min-h-[46px] w-full rounded-2xl border border-zinc-200 bg-[#FFF8F0]/40 ps-10 pe-3.5 text-sm font-medium text-zinc-900 placeholder:text-zinc-400 focus:border-[#0B7A43] focus:bg-white focus:outline-none"
                    />
                  </div>
                )}

                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="email"
                    required
                    inputMode="email"
                    autoComplete="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="name@example.com"
                    className="min-h-[46px] w-full rounded-2xl border border-zinc-200 bg-[#FFF8F0]/40 ps-10 pe-3.5 text-sm font-medium text-zinc-900 placeholder:text-zinc-400 focus:border-[#0B7A43] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="relative">
                  <KeyRound className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    autoComplete={emailMode === 'signin' ? 'current-password' : 'new-password'}
                    value={emailPassword}
                    onChange={(e) => setEmailPassword(e.target.value)}
                    placeholder="Apna Hisab Plus Password (min 6 chars)"
                    className="min-h-[46px] w-full rounded-2xl border border-zinc-200 bg-[#FFF8F0]/40 ps-10 pe-3.5 text-sm font-medium text-zinc-900 placeholder:text-zinc-400 focus:border-[#0B7A43] focus:bg-white focus:outline-none"
                  />
                </div>

                {emailError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700"
                  >
                    {emailError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={emailBusy || (emailMode === 'signin' && emailThrottle.remainingMs > 0)}
                  className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#0B7A43] px-4 text-sm font-bold text-white shadow-xs transition-all hover:brightness-105 disabled:opacity-70"
                >
                  {emailBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>
                    {emailMode === 'signin' && emailThrottle.remainingMs > 0
                      ? `Locked (${formatCooldownDuration(emailThrottle.remainingMs)})`
                      : emailMode === 'signin'
                        ? 'Sign In with Email'
                        : 'Create Account & Continue'}
                  </span>
                </button>
              </form>
            )}

            <div className="flex items-center gap-3 text-[11px] font-bold tracking-widest text-zinc-400 uppercase">
              <div className="h-px flex-1 bg-zinc-200/80" />
              <span>or</span>
              <div className="h-px flex-1 bg-zinc-200/80" />
            </div>

            {/* Working Local Device Session Path */}
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  onAgreePrivacy();
                  onContinueOfflineAuth();
                  if (!isRelogin) {
                    setStep('country');
                  }
                }}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#0B7A43] to-[#0E8F4E] px-5 text-sm font-bold text-white shadow-md shadow-emerald-900/15 transition-all hover:brightness-105 active:scale-[0.99]"
              >
                <span>
                  {isRelogin
                    ? strings.onboardingContinueHomeOffline
                    : strings.onboardingContinueOffline}
                </span>
                <ArrowRight className="h-4 w-4 rtl:rotate-180" />
              </button>

              {isRelogin && (
                <button
                  type="button"
                  onClick={() => {
                    onAgreePrivacy();
                    onContinueOfflineAuth();
                    setStep('country');
                  }}
                  className="min-h-[46px] w-full rounded-2xl border border-orange-200 bg-[#FFF8F0] px-4 text-xs font-bold text-[#F97316] transition-colors hover:bg-orange-50"
                >
                  {strings.onboardingChangeRegion}
                </button>
              )}
            </div>

            {/* Privacy Policy Footer */}
            <div className="border-t border-zinc-100 pt-4 text-center">
              <p className="text-[11px] leading-relaxed text-zinc-500">
                {strings.onboardingPrivacyNoticePrefix}{' '}
                <button
                  type="button"
                  onClick={onViewPrivacyPolicy}
                  className="font-bold text-[#0B7A43] underline underline-offset-2 hover:text-[#064E3B]"
                >
                  {strings.viewPrivacyPolicy}
                </button>
              </p>
            </div>
          </section>
        )}

        {/* ---------------- STAGE 4: COUNTRY SELECTION & AUTO CURRENCY -> MAIN APP (STAGE 5) ---------------- */}
        {(step === 'country' || step === 'currency') && (
          <section className="apna-screen-fade rounded-[28px] border border-emerald-900/10 bg-white p-6 shadow-xl shadow-emerald-950/5 sm:p-7 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setStep('login')}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-zinc-200 bg-zinc-50 text-zinc-700 transition-colors hover:bg-zinc-100"
                aria-label={strings.back}
              >
                <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
              </button>
              <span className="text-[11px] font-extrabold tracking-widest text-[#0B7A43] uppercase">
                {strings.onboardingSelectedCountryLabel}
              </span>
            </div>

            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-zinc-950">
                {strings.onboardingChooseCountryTitle}
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">
                {strings.onboardingChooseCountrySub}
              </p>
            </div>

            <CountrySelectorDropdown
              selectedCountryCode={selectedCountry}
              defaultOpen={true}
              onSelectCountry={(country) => {
                setSelectedCountry(country.countryCode);
                setSelectedCurrency(country.currencyCode);
              }}
            />

            {/* Live Selected Country & Currency Confirmation Box */}
            <div className="rounded-2xl border border-emerald-200/80 bg-[#F4FAF6] p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold tracking-wider text-emerald-800 uppercase">
                    {activeCountryOption.flag} {activeCountryOption.countryName}
                  </p>
                  <p className="mt-0.5 truncate text-sm font-extrabold text-zinc-950">
                    {activeCurrencyOption.currencyCode} ({activeCurrencyOption.displaySymbol}) —{' '}
                    {activeCurrencyOption.currencyName}
                  </p>
                </div>
                <span className="flex h-10 min-w-[44px] shrink-0 items-center justify-center rounded-xl bg-[#0B7A43] px-3 text-sm font-extrabold text-white">
                  {activeCurrencyOption.displaySymbol}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl border border-emerald-100 bg-white px-3 py-2">
                  <p className="text-[10px] font-bold text-zinc-500 uppercase">
                    {strings.totalSaved}
                  </p>
                  <p dir="ltr" className="tabular-nums mt-0.5 font-extrabold text-[#0B7A43]">
                    {formatCurrency(0, activeCurrencyOption.currencyCode)}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-100 bg-white px-3 py-2">
                  <p className="text-[10px] font-bold text-zinc-500 uppercase">
                    {strings.cashInHandLabel}
                  </p>
                  <p dir="ltr" className="tabular-nums mt-0.5 font-extrabold text-zinc-900">
                    {formatSignedCurrency(0, activeCurrencyOption.currencyCode)}
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onAgreePrivacy();
                onCompleteOnboarding({
                  countryCode: selectedCountry,
                  currencyCode: activeCurrencyOption.currencyCode,
                  currencyManuallySelected: false,
                });
              }}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#0B7A43] to-[#0E8F4E] px-5 text-sm font-bold text-white shadow-md shadow-emerald-900/15 transition-all hover:brightness-105 active:scale-[0.99]"
            >
              <CheckCircle2 className="h-4.5 w-4.5" />
              <span>{strings.onboardingConfirmAndEnter}</span>
              <ArrowRight className="h-4 w-4 rtl:rotate-180" />
            </button>
          </section>
        )}
      </div>
    </div>
  );
};
