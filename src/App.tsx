import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  Briefcase,
  Grid2X2,
  Home,
  Lock,
  Settings,
  User,
  X,
} from 'lucide-react';
import { ApnaLogo } from './components/ApnaLogo';
import { BrandSplashScreen, OnboardingFlow } from './components/OnboardingFlow';
import { ProfileDrawer } from './components/ProfileDrawer';
import { OfflineIndicatorBanner } from './components/PwaControls';
import { SecurityLockOverlay } from './components/SecurityAndWelcomeModals';
import {
  detectDeviceLanguage,
  getAppStrings,
  isRtlLanguage,
} from './i18n/appStrings';
import { BusinessScreen } from './screens/BusinessScreen';
import {
  ActionResult,
  GoalDetailScreen,
} from './screens/GoalDetailAndCreateScreens';
import { HomeHisabScreen } from './screens/HomeHisabScreen';
import { HomeScreen } from './screens/HomeScreen';
import {
  ProfileScreen,
  RemindersScreen,
} from './screens/ProfileAndRemindersScreens';
import { ProfileFilesScreen } from './screens/ProfileFilesScreen';
import { SavingsMapScreen } from './screens/SavingsMapScreen';
import {
  ApprovalsAndInfoScreen,
  FounderAdminPanelScreen,
  PrivacyPolicyScreen,
  SecurityPreferencesScreen,
  SimpleSettingsScreen,
} from './screens/SimpleSettingsAndInfoScreens';
import {
  AddSavingScreen,
  InsightsScreen,
} from './screens/WalletAddInsightsScreens';
import {
  ALL_SYNC_KEYS,
  createId,
  deleteAccountAndData,
  getAppSettings,
  getAuthSession,
  getBusinessEntries,
  getDefaultPresetGoals,
  getEntries,
  getGoalCategories,
  getGoals,
  getHomeHisabEntries,
  getLoanRepayments,
  getReminderSettings,
  getSavingsMaps,
  getSecuritySettings,
  getUserProfile,
  hasAgreedToPrivacyWelcome,
  hasCompletedOnboarding,
  saveAppSettings,
  saveAuthSession,
  saveBusinessEntries,
  saveEntries,
  saveGoalCategories,
  saveGoals,
  saveHomeHisabEntries,
  saveLoanRepayments,
  saveReminderSettings,
  saveSavingsMaps,
  saveSecuritySettings,
  saveUserProfile,
  setAgreedToPrivacyWelcome,
  setCompletedOnboarding,
} from './store/storage';
import {
  AppSettings,
  AuthSessionRecord,
  BusinessAnswers,
  BusinessEntry,
  BusinessToolType,
  GoalCategory,
  GoalStatus,
  GoalTrackingCategory,
  HomeHisabEntry,
  HomeHisabType,
  LanguageCode,
  LoanRepayment,
  MainTab,
  ReminderSettings,
  SavingsEntry,
  SavingsEntryKind,
  SavingsGoal,
  SavingsMap,
  SecuritySettings,
  SubView,
  UserProfile,
} from './types/apna';
import {
  BUSINESS_QUESTION_KEYS,
  calculateBusinessSummary,
  isAmountQuestion,
  parseBusinessAmount,
  parseSignedBusinessAmount,
} from './utils/businessCalculations';
import {
  calculateDashboardSummary,
  calculateGoalWithProgress,
  getEntrySignedDelta,
  getTodayIso,
  HOME_ACTIVE_SAVING_GOAL_IDS,
  MAX_GOAL_CATEGORIES,
} from './utils/calculations';
import { calculateHomeHisabSummary } from './utils/homeHisabCalculations';
import {
  DEFAULT_COUNTRY_CODE,
  DEFAULT_CURRENCY_CODE,
  setActiveCurrencyAndCountry,
} from './utils/currency';
import { playSaveConfirmationSound } from './utils/crypto';
import { ADS_ENABLED, requestInterstitialAdAtTransition } from './utils/adsConfig';
import {
  AMOUNT_LIMIT_EXCEEDED_ERROR,
  formatAmountWithCommas,
  isoToDdmmyyyy,
  isWithinFinancialLimit,
  isWithinSignedFinancialLimit,
  MAX_FINANCIAL_LIMIT,
  parseAmountInput,
  TOTAL_LIMIT_EXCEEDED_ERROR,
} from './utils/numberAndDate';
import {
  restoreFromOfflineDbIfNeeded,
  subscribeCrossTabSync,
  syncOfflineRecordsNow,
} from './utils/offlineSync';
import {
  getStorageEncryptionError,
  getTamperedStorageKeys,
  initEncryptedStorage,
  onEncryptedWriteFailure,
} from './utils/storageCrypto';
import {
  isReminderDueNow,
  markReminderFired,
  markReminderShownOnOpen,
  REMINDER_NOTIFICATION_BODY,
  REMINDER_NOTIFICATION_TITLE,
  shouldShowReminderOnOpen,
  showLocalNotification,
  syncReminderWithServiceWorker,
} from './utils/reminderScheduler';
import {
  OwnerAuthSession,
  revokeOwnerSessionWithBackend,
  verifyGoogleOwnerWithBackend,
} from './utils/ownerUpdateApi';
import { isPublicDemoMode } from './utils/shareLink';

const DEMO_PROFILE: UserProfile = {
  id: 'demo_user',
  name: 'Demo User',
  email: 'demo@apna.local',
  phone: '',
};

const DEMO_REMINDERS: ReminderSettings = {
  enabled: true,
  frequency: 'DAILY',
  time: '20:00',
  slot: 'SHAAM',
};

const DEMO_SECURITY: SecuritySettings = {
  pinEnabled: false,
  pinHash: '',
  pinSalt: '',
  biometricEnabled: false,
};

export default function App() {
  const isDemoMode = useMemo(() => isPublicDemoMode(), []);

  const [profile, setProfile] = useState<UserProfile>(() =>
    isDemoMode ? DEMO_PROFILE : getUserProfile()
  );
  const [goals, setGoals] = useState<SavingsGoal[]>(() =>
    isDemoMode ? getDefaultPresetGoals() : getGoals()
  );
  const [goalCategories, setGoalCategories] = useState<GoalTrackingCategory[]>(() =>
    isDemoMode ? [] : getGoalCategories()
  );
  const [entries, setEntries] = useState<SavingsEntry[]>(() =>
    isDemoMode ? [] : getEntries()
  );
  const [reminders, setReminders] = useState<ReminderSettings>(() =>
    isDemoMode ? DEMO_REMINDERS : getReminderSettings()
  );
  const [savingsMaps, setSavingsMaps] = useState<SavingsMap[]>(() =>
    isDemoMode ? [] : getSavingsMaps()
  );
  const [businessEntries, setBusinessEntries] = useState<BusinessEntry[]>(() =>
    isDemoMode ? [] : getBusinessEntries()
  );
  const [loanRepayments, setLoanRepayments] = useState<LoanRepayment[]>(() =>
    isDemoMode ? [] : getLoanRepayments()
  );
  const [homeHisabEntries, setHomeHisabEntries] = useState<HomeHisabEntry[]>(() =>
    isDemoMode ? [] : getHomeHisabEntries()
  );
  const [appSettings, setAppSettings] = useState<AppSettings>(() =>
    isDemoMode
      ? {
          language: detectDeviceLanguage(),
          languageExplicit: false,
          soundEnabled: true,
          passwordHash: '',
          passwordSalt: '',
          countryCode: DEFAULT_COUNTRY_CODE,
          currencyCode: DEFAULT_CURRENCY_CODE,
        }
      : getAppSettings()
  );
  const [securitySettings, setSecuritySettings] = useState<SecuritySettings>(() =>
    isDemoMode ? DEMO_SECURITY : getSecuritySettings()
  );
  const [privacyAgreed, setPrivacyAgreed] = useState<boolean>(() =>
    isDemoMode ? true : hasAgreedToPrivacyWelcome()
  );
  const [onboardingCompleted, setOnboardingCompleted] = useState<boolean>(() =>
    isDemoMode ? true : hasCompletedOnboarding()
  );
  const [authSession, setAuthSession] = useState<AuthSessionRecord | null>(() =>
    isDemoMode
      ? { mode: 'offline', signedInAt: new Date().toISOString() }
      : getAuthSession()
  );
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() =>
    isDemoMode ? true : !getSecuritySettings().pinEnabled
  );
  const [splashCompleted, setSplashCompleted] = useState<boolean>(() =>
    isDemoMode || !hasCompletedOnboarding()
  );
  // Owner session claims live strictly in React memory (never persisted or trusted from profile.email)
  const [ownerSession, setOwnerSession] = useState<OwnerAuthSession | null>(null);

  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [subView, setSubView] = useState<SubView>({ type: 'none' });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeReminderAlert, setActiveReminderAlert] = useState<{
    time: string;
    message: string;
    isDueRing: boolean;
  } | null>(null);
  const hasShownOpenReminderRef = useRef(false);

  const [tamperWarningDismissed, setTamperWarningDismissed] = useState(false);
  const [encryptionErrorMsg, setEncryptionErrorMsg] = useState<string | null>(() =>
    isDemoMode ? null : getStorageEncryptionError()
  );
  const tamperedStorageCount = useMemo(
    () => (isDemoMode ? 0 : getTamperedStorageKeys().length),
    [isDemoMode, isUnlocked]
  );

  const strings = useMemo(
    () => getAppStrings(appSettings.language),
    [appSettings.language]
  );

  useEffect(() => {
    if (isDemoMode) return;
    setEncryptionErrorMsg(getStorageEncryptionError());
    onEncryptedWriteFailure((_key, err) => {
      const msg =
        getStorageEncryptionError() ||
        (err instanceof Error && err.message ? err.message : strings.storageSaveError);
      setEncryptionErrorMsg(msg);
    });
    return () => {
      onEncryptedWriteFailure(null);
    };
  }, [isDemoMode, strings.storageSaveError]);

  // Keep centralized currency module synchronized with active AppSettings safely inside effect
  useEffect(() => {
    setActiveCurrencyAndCountry(appSettings.currencyCode, appSettings.countryCode);
  }, [appSettings.currencyCode, appSettings.countryCode]);

  useEffect(() => {
    document.documentElement.lang = appSettings.language;
    document.documentElement.dir = isRtlLanguage(appSettings.language) ? 'rtl' : 'ltr';
  }, [appSettings.language]);

  useEffect(() => {
    document.documentElement.style.fontSize =
      appSettings.uiScale === 'comfortable' ? '17.5px' : '16px';
  }, [appSettings.uiScale]);

  // Auto-relock PIN when app returns after >60s in background (protects brief picker trips while securing abandoned sessions)
  const backgroundedAtRef = useRef<number | null>(null);
  useEffect(() => {
    if (isDemoMode || !onboardingCompleted || !securitySettings.pinEnabled) {
      backgroundedAtRef.current = null;
      return;
    }
    const handleVisibilityRelock = () => {
      if (document.visibilityState === 'hidden') {
        backgroundedAtRef.current = Date.now();
      } else if (document.visibilityState === 'visible') {
        const hiddenAt = backgroundedAtRef.current;
        backgroundedAtRef.current = null;
        if (hiddenAt !== null && Date.now() - hiddenAt > 60_000 && isUnlocked) {
          setIsUnlocked(false);
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityRelock);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityRelock);
    };
  }, [isDemoMode, onboardingCompleted, securitySettings.pinEnabled, isUnlocked]);

  const refreshAll = useCallback(() => {
    if (isDemoMode) return;
    setProfile(getUserProfile());
    setGoals(getGoals());
    setGoalCategories(getGoalCategories());
    setEntries(getEntries());
    setReminders(getReminderSettings());
    setSavingsMaps(getSavingsMaps());
    setBusinessEntries(getBusinessEntries());
    setLoanRepayments(getLoanRepayments());
    setHomeHisabEntries(getHomeHisabEntries());
    const nextSettings = getAppSettings();
    setActiveCurrencyAndCountry(nextSettings.currencyCode, nextSettings.countryCode);
    setAppSettings(nextSettings);
    setSecuritySettings(getSecuritySettings());
    setPrivacyAgreed(hasAgreedToPrivacyWelcome());
    setOnboardingCompleted(hasCompletedOnboarding());
    setAuthSession(getAuthSession());
    setEncryptionErrorMsg(getStorageEncryptionError());
  }, [isDemoMode]);

  // Offline-first IndexedDB recovery, online auto-sync, and cross-tab live sync
  useEffect(() => {
    if (isDemoMode) return;
    let active = true;

    void restoreFromOfflineDbIfNeeded(ALL_SYNC_KEYS).then(async (restored) => {
      if (restored && active) {
        await initEncryptedStorage();
        if (active) refreshAll();
      }
      if (navigator.onLine) {
        void syncOfflineRecordsNow(ALL_SYNC_KEYS);
      }
    });

    const handleOnline = () => {
      void syncOfflineRecordsNow(ALL_SYNC_KEYS);
    };
    window.addEventListener('online', handleOnline);
    const unsub = subscribeCrossTabSync(() => {
      refreshAll();
    });

    return () => {
      active = false;
      window.removeEventListener('online', handleOnline);
      unsub();
    };
  }, [isDemoMode, refreshAll]);

  const goalsWithProgress = useMemo(() => {
    return goals.map((goal) =>
      calculateGoalWithProgress(
        goal,
        entries.filter((e) => e.goalId === goal.id)
      )
    );
  }, [goals, entries]);

  const summary = useMemo(
    () => calculateDashboardSummary(goalsWithProgress, entries),
    [goalsWithProgress, entries]
  );

  const savingMoneyBalance = useMemo(
    () => goalsWithProgress.find((g) => g.id === 'goal_saving_money')?.totalSaved ?? 0,
    [goalsWithProgress]
  );

  const businessSummary = useMemo(
    () => calculateBusinessSummary(businessEntries, loanRepayments, 'ALL'),
    [businessEntries, loanRepayments]
  );

  const businessSummaryMonthly = useMemo(
    () => calculateBusinessSummary(businessEntries, loanRepayments, 'MONTHLY'),
    [businessEntries, loanRepayments]
  );

  const homeHisabSummary = useMemo(
    () => calculateHomeHisabSummary(homeHisabEntries, 'ALL'),
    [homeHisabEntries]
  );

  // Sync reminder schedule with Service Worker whenever reminder settings change
  useEffect(() => {
    if (isDemoMode) return;
    void syncReminderWithServiceWorker(
      reminders,
      REMINDER_NOTIFICATION_TITLE,
      REMINDER_NOTIFICATION_BODY
    );
  }, [isDemoMode, reminders]);

  const needsOnboarding = !isDemoMode && (!onboardingCompleted || !authSession || !privacyAgreed);

  // Check reminders on app open, on focus/visibility restore, and every 15s while open
  useEffect(() => {
    if (isDemoMode || !isUnlocked || needsOnboarding) return;

    const evaluateReminder = (fromInitialOpen: boolean) => {
      if (!reminders.enabled) return;

      if (isReminderDueNow(reminders)) {
        hasShownOpenReminderRef.current = true;
        markReminderFired(reminders);
        void showLocalNotification(
          REMINDER_NOTIFICATION_TITLE,
          REMINDER_NOTIFICATION_BODY,
          {
            ringAlarm: true,
            soundEnabled: appSettings.soundEnabled,
          }
        );
        setActiveReminderAlert({
          time: reminders.time,
          message: REMINDER_NOTIFICATION_BODY,
          isDueRing: true,
        });
        return;
      }

      if (
        fromInitialOpen &&
        !hasShownOpenReminderRef.current &&
        shouldShowReminderOnOpen(reminders)
      ) {
        hasShownOpenReminderRef.current = true;
        markReminderShownOnOpen();
        setActiveReminderAlert({
          time: reminders.time,
          message: REMINDER_NOTIFICATION_BODY,
          isDueRing: false,
        });
      }
    };

    evaluateReminder(true);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        evaluateReminder(false);
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    const intervalId = window.setInterval(() => evaluateReminder(false), 15_000);

    return () => {
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.clearInterval(intervalId);
    };
  }, [isDemoMode, isUnlocked, needsOnboarding, reminders, appSettings.soundEnabled]);

  const handleUpdateProfile = (next: UserProfile) => {
    if (!isDemoMode) {
      saveUserProfile(next);
    }
    setProfile(next);
  };

  const handleUpdateAppSettings = (next: AppSettings) => {
    setActiveCurrencyAndCountry(next.currencyCode, next.countryCode);
    if (!isDemoMode) {
      saveAppSettings(next);
    }
    setAppSettings(next);
  };

  const handleSignOut = () => {
    if (isDemoMode) return;
    if (ownerSession?.ownerToken) {
      void revokeOwnerSessionWithBackend(ownerSession.ownerToken);
    }
    setOwnerSession(null);
    saveAuthSession(null);
    setAuthSession(null);
    if (securitySettings.pinEnabled) {
      setIsUnlocked(false);
    }
    setSubView({ type: 'none' });
    setActiveTab('home');
  };

  const handleDeleteAccount = async (deleteFinancialRecords: boolean) => {
    if (isDemoMode) return;
    if (ownerSession?.ownerToken) {
      void revokeOwnerSessionWithBackend(ownerSession.ownerToken);
    }
    await deleteAccountAndData({
      deleteFinancialRecords,
      accountEmail: authSession?.email || profile.email,
    });
    setOwnerSession(null);
    setAuthSession(null);
    setSubView({ type: 'none' });
    setActiveTab('home');
    if (deleteFinancialRecords) {
      setGoals([]);
      setGoalCategories([]);
      setEntries([]);
      setSavingsMaps([]);
      setBusinessEntries([]);
      setLoanRepayments([]);
      setHomeHisabEntries([]);
      setSecuritySettings({
        pinEnabled: false,
        pinHash: '',
        pinSalt: '',
        biometricEnabled: false,
      });
      setPrivacyAgreed(false);
      setOnboardingCompleted(false);
      setIsUnlocked(true);
      setProfile({
        id: 'user_local',
        name: 'Apna Hisab User',
        email: '',
        phone: '',
      });
      setReminders({
        enabled: true,
        frequency: 'DAILY',
        time: '20:00',
        slot: 'SHAAM',
      });
      setActiveCurrencyAndCountry(DEFAULT_CURRENCY_CODE, DEFAULT_COUNTRY_CODE);
      setAppSettings({
        language: detectDeviceLanguage(),
        languageExplicit: false,
        soundEnabled: true,
        passwordHash: '',
        passwordSalt: '',
        countryCode: DEFAULT_COUNTRY_CODE,
        currencyCode: DEFAULT_CURRENCY_CODE,
        currencyManuallySelected: false,
        hideBalanceOnLaunch: true,
        uiScale: 'standard',
      });
    } else {
      refreshAll();
    }
  };

  const handleChangeLanguage = (language: LanguageCode) => {
    handleUpdateAppSettings({ ...appSettings, language, languageExplicit: true });
  };

  const handleUpdateSecurity = (next: SecuritySettings): boolean => {
    if (isDemoMode) {
      // Never enable persistent PIN locks inside shared public demo sessions
      setSecuritySettings({ ...next, pinEnabled: false });
      setIsUnlocked(true);
      return true;
    }
    const saved = saveSecuritySettings(next);
    if (!saved) {
      return false;
    }
    const persisted = getSecuritySettings();
    setSecuritySettings(persisted);
    if (!persisted.pinEnabled) {
      setIsUnlocked(true);
    }
    return true;
  };

  const handleSaveMaps = (next: SavingsMap[]) => {
    if (!isDemoMode) {
      saveSavingsMaps(next);
    }
    setSavingsMaps(next);
  };

  const handleUpdateTarget = (goalId: string, targetAmount: number, targetDate: string) => {
    if (!isWithinFinancialLimit(targetAmount)) {
      return;
    }
    const baseGoals = isDemoMode ? goals : getGoals();
    const nextGoals = baseGoals.map((g) =>
      g.id === goalId ? { ...g, targetAmount, targetDate } : g
    );
    if (!isDemoMode) {
      saveGoals(nextGoals);
    }
    setGoals(nextGoals);
  };

  const handleUpdateGoalDetails = (payload: {
    goalId: string;
    name?: string;
    targetAmount?: number;
    targetDate?: string;
    status?: GoalStatus;
  }): ActionResult => {
    if (typeof payload.targetAmount === 'number' && !isWithinFinancialLimit(payload.targetAmount)) {
      return { ok: false, error: AMOUNT_LIMIT_EXCEEDED_ERROR };
    }
    const baseGoals = isDemoMode ? goals : getGoals();
    const goalTotalSaved =
      goalsWithProgress.find((g) => g.id === payload.goalId)?.totalSaved ?? 0;

    const nextGoals = baseGoals.map((g) => {
      if (g.id !== payload.goalId) return g;
      const nextTarget =
        typeof payload.targetAmount === 'number' ? payload.targetAmount : g.targetAmount;
      let nextStatus = payload.status ?? g.status ?? 'active';
      if (
        !payload.status &&
        nextStatus === 'completed' &&
        nextTarget > 0 &&
        goalTotalSaved < nextTarget
      ) {
        nextStatus = 'active';
      }
      return {
        ...g,
        ...(typeof payload.name === 'string' && payload.name.trim()
          ? { name: payload.name.trim() }
          : {}),
        targetAmount: nextTarget,
        targetDate: payload.targetDate ?? g.targetDate,
        status: nextStatus,
      };
    });

    if (!isDemoMode) {
      const saved = saveGoals(nextGoals);
      if (!saved) {
        return { ok: false, error: strings.storageSaveError };
      }
      setGoals(getGoals());
    } else {
      setGoals(nextGoals);
    }
    return { ok: true };
  };

  const handleAddSaving = (
    goalId: string,
    amount: number,
    date: string,
    notes: string,
    kind: SavingsEntryKind = 'add',
    allocateFromGoalId?: string
  ): ActionResult => {
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, error: strings.invalidAmountError };
    }
    if (!isWithinFinancialLimit(amount)) {
      return { ok: false, error: AMOUNT_LIMIT_EXCEEDED_ERROR };
    }
    const baseEntries = isDemoMode ? entries : getEntries();

    const currentGoalBalance = Math.max(
      0,
      baseEntries
        .filter((e) => e.goalId === goalId)
        .reduce((sum, e) => sum + getEntrySignedDelta(e), 0)
    );

    if (kind === 'withdraw') {
      if (amount > currentGoalBalance) {
        return { ok: false, error: strings.withdrawExceedsSavedError };
      }
    } else {
      if (currentGoalBalance + amount > MAX_FINANCIAL_LIMIT) {
        return { ok: false, error: TOTAL_LIMIT_EXCEEDED_ERROR };
      }
      if (HOME_ACTIVE_SAVING_GOAL_IDS.has(goalId)) {
        const netDashboardDelta =
          allocateFromGoalId && HOME_ACTIVE_SAVING_GOAL_IDS.has(allocateFromGoalId)
            ? 0
            : amount;
        const activeTotalBefore = baseEntries
          .filter((e) => HOME_ACTIVE_SAVING_GOAL_IDS.has(e.goalId))
          .reduce((sum, e) => sum + getEntrySignedDelta(e), 0);
        if (Math.max(0, activeTotalBefore) + netDashboardDelta > MAX_FINANCIAL_LIMIT) {
          return { ok: false, error: TOTAL_LIMIT_EXCEEDED_ERROR };
        }
      }
    }

    const isTransfer =
      kind === 'add' &&
      Boolean(allocateFromGoalId) &&
      allocateFromGoalId !== goalId;

    if (isTransfer && allocateFromGoalId) {
      const sourceBalance = Math.max(
        0,
        baseEntries
          .filter((e) => e.goalId === allocateFromGoalId)
          .reduce((sum, e) => sum + getEntrySignedDelta(e), 0)
      );
      if (amount > sourceBalance) {
        return { ok: false, error: strings.insufficientSavingMoneyError };
      }
    }

    const now = Date.now();
    const pairId = isTransfer ? createId('xfer') : undefined;
    const newEntry: SavingsEntry = {
      id: createId('ent'),
      goalId,
      ...(pairId ? { transferPairId: pairId, sourceGoalId: allocateFromGoalId } : {}),
      amount,
      date,
      notes,
      ...(kind === 'withdraw' ? { kind: 'withdraw' as const } : {}),
      createdAt: now,
    };

    const pairedEntries: SavingsEntry[] = [newEntry];

    if (isTransfer && allocateFromGoalId && pairId) {
      const targetName = goals.find((g) => g.id === goalId)?.name ?? 'Custom Goal';
      const sourceWithdraw: SavingsEntry = {
        id: createId('ent'),
        goalId: allocateFromGoalId,
        transferPairId: pairId,
        amount,
        date,
        notes: notes ? `${notes} (${targetName})` : `Allocated to ${targetName}`,
        kind: 'withdraw',
        createdAt: now - 1,
      };
      pairedEntries.push(sourceWithdraw);
    }

    const nextEntries = [...pairedEntries, ...baseEntries];
    if (isDemoMode) {
      setEntries(nextEntries);
    } else {
      const saved = saveEntries(nextEntries);
      if (!saved) {
        return { ok: false, error: strings.storageSaveError };
      }
      setEntries(getEntries());
    }
    if (appSettings.soundEnabled) {
      playSaveConfirmationSound();
    }
    return { ok: true };
  };

  const handleUpdateEntry = (
    entryId: string,
    goalId: string,
    amount: number,
    date: string,
    notes: string
  ): ActionResult => {
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, error: strings.invalidAmountError };
    }
    if (!isWithinFinancialLimit(amount)) {
      return { ok: false, error: AMOUNT_LIMIT_EXCEEDED_ERROR };
    }
    const baseEntries = isDemoMode ? entries : getEntries();
    const targetEntry = baseEntries.find((e) => e.id === entryId);
    if (!targetEntry) {
      return { ok: false, error: strings.storageSaveError };
    }

    let next: SavingsEntry[];

    if (targetEntry.transferPairId) {
      const pairId = targetEntry.transferPairId;
      const pairedEntries = baseEntries.filter((e) => e.transferPairId === pairId);
      const sourceEntry = pairedEntries.find((e) => e.kind === 'withdraw');
      const destEntry = pairedEntries.find((e) => e.kind !== 'withdraw');

      if (sourceEntry) {
        const sourceBalanceWithoutPair = Math.max(
          0,
          baseEntries
            .filter((e) => e.goalId === sourceEntry.goalId && e.id !== sourceEntry.id)
            .reduce((sum, e) => sum + getEntrySignedDelta(e), 0)
        );
        if (amount > sourceBalanceWithoutPair) {
          return { ok: false, error: strings.insufficientSavingMoneyError };
        }
      }

      if (destEntry?.categoryId) {
        const otherCatDelta = baseEntries
          .filter((e) => e.categoryId === destEntry.categoryId && e.id !== destEntry.id)
          .reduce((sum, e) => sum + getEntrySignedDelta(e), 0);
        if (otherCatDelta + amount < 0) {
          return { ok: false, error: strings.withdrawExceedsSavedError };
        }
      }

      next = baseEntries.map((e) => {
        if (e.id === entryId) {
          return { ...e, amount, date, notes };
        }
        if (e.transferPairId === pairId) {
          return { ...e, amount, date };
        }
        return e;
      });

      const destGoalId = destEntry?.goalId ?? goalId;
      const destTotalAfter = next
        .filter((e) => e.goalId === destGoalId)
        .reduce((sum, e) => sum + getEntrySignedDelta(e), 0);
      if (destTotalAfter > MAX_FINANCIAL_LIMIT) {
        return { ok: false, error: TOTAL_LIMIT_EXCEEDED_ERROR };
      }
    } else {
      const candidate: SavingsEntry = { ...targetEntry, goalId, amount, date, notes };
      if (targetEntry.categoryId) {
        const catTotalAfter = baseEntries
          .map((e) => (e.id === entryId ? candidate : e))
          .filter((e) => e.categoryId === targetEntry.categoryId)
          .reduce((sum, e) => sum + getEntrySignedDelta(e), 0);
        if (catTotalAfter < 0) {
          return { ok: false, error: strings.withdrawExceedsSavedError };
        }
        if (catTotalAfter > MAX_FINANCIAL_LIMIT) {
          return { ok: false, error: TOTAL_LIMIT_EXCEEDED_ERROR };
        }
      }
      const goalTotalAfter = baseEntries
        .map((e) => (e.id === entryId ? candidate : e))
        .filter((e) => e.goalId === goalId)
        .reduce((sum, e) => sum + getEntrySignedDelta(e), 0);
      if (goalTotalAfter < 0) {
        return { ok: false, error: strings.withdrawExceedsSavedError };
      }
      if (goalTotalAfter > MAX_FINANCIAL_LIMIT) {
        return { ok: false, error: TOTAL_LIMIT_EXCEEDED_ERROR };
      }

      next = baseEntries.map((e) => (e.id === entryId ? candidate : e));
    }

    if (isDemoMode) {
      setEntries(next);
    } else {
      const saved = saveEntries(next);
      if (!saved) {
        return { ok: false, error: strings.storageSaveError };
      }
      setEntries(getEntries());
    }
    return { ok: true };
  };

  const handleDeleteEntry = (entryId: string): ActionResult => {
    const baseEntries = isDemoMode ? entries : getEntries();
    const baseCategories = isDemoMode ? goalCategories : getGoalCategories();
    const targetEntry = baseEntries.find((e) => e.id === entryId);
    if (!targetEntry) {
      return { ok: false, error: strings.storageSaveError };
    }

    const pairId = targetEntry.transferPairId;
    const nextEntries = baseEntries.filter(
      (e) => e.id !== entryId && !(pairId && e.transferPairId === pairId)
    );

    const remainingCategoryIds = new Set(
      nextEntries.map((e) => e.categoryId).filter((id): id is string => Boolean(id))
    );
    const nextCategories = baseCategories.filter((c) => remainingCategoryIds.has(c.id));
    const categoriesChanged = nextCategories.length !== baseCategories.length;

    if (isDemoMode) {
      setEntries(nextEntries);
      if (categoriesChanged) {
        setGoalCategories(nextCategories);
      }
    } else {
      const entriesSaved = saveEntries(nextEntries);
      if (!entriesSaved) {
        return { ok: false, error: strings.storageSaveError };
      }
      if (categoriesChanged) {
        const catsSaved = saveGoalCategories(nextCategories);
        if (!catsSaved) {
          saveEntries(baseEntries);
          return { ok: false, error: strings.storageSaveError };
        }
        setGoalCategories(getGoalCategories());
      }
      setEntries(getEntries());
    }
    return { ok: true };
  };

  const handleSaveBusinessEntry = (payload: {
    id?: string;
    tool: BusinessToolType;
    answers: BusinessAnswers;
  }): ActionResult => {
    for (const k of BUSINESS_QUESTION_KEYS) {
      const val = payload.answers[k];
      if (!val || !isAmountQuestion(payload.tool, k)) continue;
      if (payload.tool === 'profit' && k === 'q4') {
        if (!isWithinSignedFinancialLimit(parseSignedBusinessAmount(val))) {
          return { ok: false, error: AMOUNT_LIMIT_EXCEEDED_ERROR };
        }
      } else {
        const parsed = parseAmountInput(val);
        if (parsed === null || !isWithinFinancialLimit(parsed)) {
          return { ok: false, error: AMOUNT_LIMIT_EXCEEDED_ERROR };
        }
      }
    }

    if (payload.tool === 'cash_in_hand') {
      const cashTotal = BUSINESS_QUESTION_KEYS.reduce(
        (sum, k) => sum + parseBusinessAmount(payload.answers[k]),
        0
      );
      if (cashTotal > MAX_FINANCIAL_LIMIT) {
        return { ok: false, error: TOTAL_LIMIT_EXCEEDED_ERROR };
      }
    }

    const now = Date.now();
    const base = isDemoMode ? businessEntries : getBusinessEntries();
    let next: BusinessEntry[];
    if (payload.id) {
      next = base.map((item) =>
        item.id === payload.id
          ? { ...item, answers: payload.answers, updatedAt: now }
          : item
      );
    } else {
      const created: BusinessEntry = {
        id: createId('biz'),
        tool: payload.tool,
        answers: payload.answers,
        autoDate: getTodayIso(),
        createdAt: now,
        updatedAt: now,
      };
      next = [created, ...base];
    }

    // Check raw cumulative totals before committing so values above 1,000,000,000 are rejected cleanly
    const rawIncome = next
      .filter((e) => e.tool === 'earning')
      .reduce((sum, e) => sum + parseBusinessAmount(e.answers.q3), 0);
    const rawExpenses = next
      .filter((e) => e.tool === 'expense')
      .reduce((sum, e) => sum + parseBusinessAmount(e.answers.q3), 0);
    const rawLoansGiven = next
      .filter((e) => e.tool === 'loan_given')
      .reduce((sum, e) => sum + parseBusinessAmount(e.answers.q2), 0);
    const rawLoansTaken = next
      .filter((e) => e.tool === 'loan_taken')
      .reduce((sum, e) => sum + parseBusinessAmount(e.answers.q2), 0);
    if (
      rawIncome > MAX_FINANCIAL_LIMIT ||
      rawExpenses > MAX_FINANCIAL_LIMIT ||
      rawLoansGiven > MAX_FINANCIAL_LIMIT ||
      rawLoansTaken > MAX_FINANCIAL_LIMIT
    ) {
      return { ok: false, error: TOTAL_LIMIT_EXCEEDED_ERROR };
    }

    if (isDemoMode) {
      setBusinessEntries(next);
    } else {
      const saved = saveBusinessEntries(next);
      if (!saved) {
        return { ok: false, error: strings.storageSaveError };
      }
      setBusinessEntries(getBusinessEntries());
    }
    if (appSettings.soundEnabled) {
      playSaveConfirmationSound();
    }
    return { ok: true };
  };

  const handleSaveBusinessSaving = (payload: {
    amount: number;
    date: string;
    notes: string;
  }): ActionResult => {
    if (!Number.isFinite(payload.amount) || payload.amount <= 0) {
      return { ok: false, error: strings.invalidAmountError };
    }
    if (!isWithinFinancialLimit(payload.amount)) {
      return { ok: false, error: AMOUNT_LIMIT_EXCEEDED_ERROR };
    }
    const base = isDemoMode ? businessEntries : getBusinessEntries();
    const rawIncomeBefore = base
      .filter((e) => e.tool === 'earning')
      .reduce((sum, e) => sum + parseBusinessAmount(e.answers.q3), 0);
    if (rawIncomeBefore + payload.amount > MAX_FINANCIAL_LIMIT) {
      return { ok: false, error: TOTAL_LIMIT_EXCEEDED_ERROR };
    }

    const now = Date.now();
    const created: BusinessEntry = {
      id: createId('biz'),
      tool: 'earning',
      answers: {
        q3: formatAmountWithCommas(payload.amount),
        q4: isoToDdmmyyyy(payload.date),
        ...(payload.notes ? { q6: payload.notes } : {}),
      },
      autoDate: payload.date,
      createdAt: now,
      updatedAt: now,
    };
    const next = [created, ...base];
    if (isDemoMode) {
      setBusinessEntries(next);
    } else {
      const saved = saveBusinessEntries(next);
      if (!saved) {
        return { ok: false, error: strings.storageSaveError };
      }
      setBusinessEntries(getBusinessEntries());
    }
    if (appSettings.soundEnabled) {
      playSaveConfirmationSound();
    }
    return { ok: true };
  };

  const handleDeleteBusinessEntry = (entryId: string) => {
    const baseEntries = isDemoMode ? businessEntries : getBusinessEntries();
    const nextEntries = baseEntries.filter((e) => e.id !== entryId);
    const baseRepayments = isDemoMode ? loanRepayments : getLoanRepayments();
    const nextRepayments = baseRepayments.filter((r) => r.loanEntryId !== entryId);
    if (isDemoMode) {
      setBusinessEntries(nextEntries);
      setLoanRepayments(nextRepayments);
    } else {
      saveBusinessEntries(nextEntries);
      saveLoanRepayments(nextRepayments);
      setBusinessEntries(getBusinessEntries());
      setLoanRepayments(getLoanRepayments());
    }
  };

  const handleAddLoanRepayment = (payload: {
    loanEntryId: string;
    direction: 'IN_FROM_BORROWER' | 'OUT_TO_LENDER';
    partyName: string;
    amount: number;
    date: string;
    method?: string;
    notes?: string;
  }): ActionResult => {
    if (!Number.isFinite(payload.amount) || payload.amount <= 0) {
      return { ok: false, error: strings.invalidAmountError };
    }
    if (!isWithinFinancialLimit(payload.amount)) {
      return { ok: false, error: AMOUNT_LIMIT_EXCEEDED_ERROR };
    }
    const base = isDemoMode ? loanRepayments : getLoanRepayments();
    const directionTotalBefore = base
      .filter((r) => r.direction === payload.direction)
      .reduce((sum, r) => sum + (Number.isFinite(r.amount) ? Math.max(0, r.amount) : 0), 0);
    if (directionTotalBefore + payload.amount > MAX_FINANCIAL_LIMIT) {
      return { ok: false, error: TOTAL_LIMIT_EXCEEDED_ERROR };
    }

    const newRep: LoanRepayment = {
      id: createId('rep'),
      loanEntryId: payload.loanEntryId,
      direction: payload.direction,
      partyName: payload.partyName,
      amount: payload.amount,
      date: payload.date,
      method: payload.method,
      notes: payload.notes,
      createdAt: Date.now(),
    };
    const next = [newRep, ...base];
    if (isDemoMode) {
      setLoanRepayments(next);
    } else {
      const saved = saveLoanRepayments(next);
      if (!saved) {
        return { ok: false, error: strings.storageSaveError };
      }
      setLoanRepayments(getLoanRepayments());
    }
    if (appSettings.soundEnabled) {
      playSaveConfirmationSound();
    }
    return { ok: true };
  };

  const handleDeleteLoanRepayment = (repaymentId: string) => {
    const base = isDemoMode ? loanRepayments : getLoanRepayments();
    const next = base.filter((r) => r.id !== repaymentId);
    if (isDemoMode) {
      setLoanRepayments(next);
    } else {
      saveLoanRepayments(next);
      setLoanRepayments(getLoanRepayments());
    }
  };

  const handleSaveHomeHisabEntry = (payload: {
    id?: string;
    type: HomeHisabType;
    amount: number;
    partyOrItem: string;
    date: string;
  }): ActionResult => {
    if (!Number.isFinite(payload.amount) || payload.amount <= 0) {
      return { ok: false, error: strings.invalidAmountError };
    }
    if (!isWithinFinancialLimit(payload.amount)) {
      return { ok: false, error: AMOUNT_LIMIT_EXCEEDED_ERROR };
    }
    const trimmed = payload.partyOrItem.trim();
    if (!trimmed) {
      return { ok: false, error: 'Please enter a valid description.' };
    }
    const now = Date.now();
    const base = isDemoMode ? homeHisabEntries : getHomeHisabEntries();
    let next: HomeHisabEntry[];
    if (payload.id) {
      next = base.map((item) =>
        item.id === payload.id
          ? {
              ...item,
              type: payload.type,
              amount: payload.amount,
              partyOrItem: trimmed,
              date: payload.date,
              updatedAt: now,
            }
          : item
      );
    } else {
      const created: HomeHisabEntry = {
        id: createId('hh'),
        type: payload.type,
        amount: payload.amount,
        partyOrItem: trimmed,
        date: payload.date,
        createdAt: now,
        updatedAt: now,
      };
      next = [created, ...base];
    }

    const totalIncomeAfter = next
      .filter((e) => e.type === 'income')
      .reduce((sum, e) => sum + (Number.isFinite(e.amount) ? Math.max(0, e.amount) : 0), 0);
    const totalExpenseAfter = next
      .filter((e) => e.type === 'expense')
      .reduce((sum, e) => sum + (Number.isFinite(e.amount) ? Math.max(0, e.amount) : 0), 0);
    if (totalIncomeAfter > MAX_FINANCIAL_LIMIT || totalExpenseAfter > MAX_FINANCIAL_LIMIT) {
      return { ok: false, error: TOTAL_LIMIT_EXCEEDED_ERROR };
    }

    if (isDemoMode) {
      setHomeHisabEntries(next);
    } else {
      const saved = saveHomeHisabEntries(next);
      if (!saved) {
        return { ok: false, error: strings.storageSaveError };
      }
      setHomeHisabEntries(getHomeHisabEntries());
    }
    if (appSettings.soundEnabled) {
      playSaveConfirmationSound();
    }
    return { ok: true };
  };

  const handleDeleteHomeHisabEntry = (entryId: string) => {
    const base = isDemoMode ? homeHisabEntries : getHomeHisabEntries();
    const next = base.filter((e) => e.id !== entryId);
    if (isDemoMode) {
      setHomeHisabEntries(next);
    } else {
      saveHomeHisabEntries(next);
      setHomeHisabEntries(getHomeHisabEntries());
    }
  };

  const handleDeleteGoal = (goalId: string) => {
    const baseGoals = isDemoMode ? goals : getGoals();
    const baseEntries = isDemoMode ? entries : getEntries();
    const baseCategories = isDemoMode ? goalCategories : getGoalCategories();

    const deletedPairIds = new Set(
      baseEntries
        .filter((e) => e.goalId === goalId && Boolean(e.transferPairId))
        .map((e) => e.transferPairId as string)
    );

    const nextGoals = baseGoals.filter((g) => g.id !== goalId);
    const nextEntries = baseEntries.filter(
      (e) =>
        e.goalId !== goalId &&
        !(e.transferPairId && deletedPairIds.has(e.transferPairId))
    );
    const remainingCategoryIds = new Set(
      nextEntries.map((e) => e.categoryId).filter((id): id is string => Boolean(id))
    );
    const nextCategories = baseCategories
      .filter((c) => remainingCategoryIds.has(c.id))
      .map((c) => (c.goalId === goalId ? { ...c, goalId: undefined } : c));

    if (isDemoMode) {
      setGoals(nextGoals);
      setEntries(nextEntries);
      setGoalCategories(nextCategories);
    } else {
      const goalsSaved = saveGoals(nextGoals);
      const entriesSaved = saveEntries(nextEntries);
      const catsSaved = saveGoalCategories(nextCategories);
      if (goalsSaved && entriesSaved && catsSaved) {
        refreshAll();
      } else {
        saveGoals(baseGoals);
        saveEntries(baseEntries);
        saveGoalCategories(baseCategories);
        return;
      }
    }

    setSubView({ type: 'none' });
    setActiveTab('home');
  };

  const handleUpdateReminders = (next: ReminderSettings) => {
    hasShownOpenReminderRef.current = true;
    if (!isDemoMode) {
      saveReminderSettings(next);
    }
    setReminders(next);
  };

  const selectTab = (tab: MainTab) => {
    const wasViewingDashboardOrHome = subView.type === 'none';
    setActiveTab(tab);
    setSubView({ type: 'none' });
    if (ADS_ENABLED && wasViewingDashboardOrHome && tab === 'insights') {
      void requestInterstitialAdAtTransition('insights_opened', {
        isEnteringOrEditingFinancialRecord: false,
      });
    }
  };

  const handleDrawerNavigate = (
    target:
      | 'edit_profile'
      | 'account'
      | 'privacy_policy'
      | 'approvals'
      | 'savings_map'
      | 'insights'
      | 'my_earnings'
      | 'security'
      | 'settings'
      | 'more_info'
      | 'support'
      | 'rewards'
  ) => {
    switch (target) {
      case 'edit_profile':
        setSubView({ type: 'settings', section: 'personal' });
        break;
      case 'account':
        selectTab('profile');
        break;
      case 'privacy_policy':
        setSubView({ type: 'privacy_policy' });
        break;
      case 'approvals':
      case 'more_info':
        setSubView({ type: 'approvals' });
        break;
      case 'savings_map':
        selectTab('map');
        break;
      case 'insights':
        selectTab('insights');
        break;
      case 'my_earnings':
        selectTab('business');
        break;
      case 'security':
        setSubView({ type: 'security' });
        break;
      case 'settings':
        setSubView({ type: 'settings' });
        break;
      case 'support':
        setSubView({ type: 'support' });
        break;
      case 'rewards':
        setSubView({ type: 'rewards' });
        break;
    }
  };

  const selectedGoal =
    subView.type === 'goal_details'
      ? goalsWithProgress.find((g) => g.id === subView.goalId)
      : undefined;
  const selectedGoalEntries =
    subView.type === 'goal_details'
      ? entries.filter((e) => e.goalId === subView.goalId)
      : [];

  if (!splashCompleted) {
    return (
      <BrandSplashScreen
        durationMs={4000}
        subtitle={strings.onboardingTrustedSubtitle}
        onContinue={() => setSplashCompleted(true)}
      />
    );
  }

  // Enforce configured 4-digit PIN / Biometric lock BEFORE returning onboarding/re-login views
  if (!isDemoMode && onboardingCompleted && securitySettings.pinEnabled && !isUnlocked) {
    return (
      <SecurityLockOverlay
        security={securitySettings}
        strings={strings}
        onUpgradeSecurity={handleUpdateSecurity}
        onUnlocked={() => setIsUnlocked(true)}
      />
    );
  }

  if (needsOnboarding) {
    if (subView.type === 'privacy_policy') {
      return (
        <div className="min-h-screen bg-[#FFF8F0] px-4 py-6 text-zinc-950">
          <PrivacyPolicyScreen
            strings={strings}
            onBack={() => setSubView({ type: 'none' })}
          />
        </div>
      );
    }

    const startStep = !onboardingCompleted ? 'brand_intro' : 'login';

    return (
      <OnboardingFlow
        initialStep={startStep}
        initialCountryCode={appSettings.countryCode}
        initialCurrencyCode={appSettings.currencyCode}
        initialCurrencyManuallySelected={Boolean(appSettings.currencyManuallySelected)}
        profileEmailHint={profile.email}
        privacyAgreed={privacyAgreed}
        isRelogin={onboardingCompleted}
        strings={strings}
        onAgreePrivacy={() => {
          setAgreedToPrivacyWelcome();
          setPrivacyAgreed(true);
        }}
        onViewPrivacyPolicy={() => setSubView({ type: 'privacy_policy' })}
        onGoogleAuthSuccess={(auth) => {
          setAgreedToPrivacyWelcome();
          setPrivacyAgreed(true);
          const session: AuthSessionRecord = {
            mode: 'google',
            uid: auth.uid,
            email: auth.email,
            displayName: auth.displayName,
            signedInAt: new Date().toISOString(),
            expiresAt: auth.expiresAt,
          };
          saveAuthSession(session);
          setAuthSession(session);
          setOwnerSession(null);
          if (auth.accessToken) {
            void verifyGoogleOwnerWithBackend(auth.accessToken).then((verified) => {
              setOwnerSession(verified);
            });
          }
          handleUpdateProfile({
            ...profile,
            name:
              !profile.name.trim() ||
              profile.name.trim() === 'Muhammad' ||
              profile.name.trim() === 'Apna Hisab User'
                ? auth.displayName
                : profile.name,
            email: auth.email,
            ...(auth.photoDataUrl && !profile.photoDataUrl
              ? { photoDataUrl: auth.photoDataUrl }
              : {}),
          });
        }}
        onEmailAuthSuccess={(auth) => {
          setAgreedToPrivacyWelcome();
          setPrivacyAgreed(true);
          setOwnerSession(null);
          const session: AuthSessionRecord = {
            mode: 'email',
            email: auth.email,
            displayName: auth.displayName,
            signedInAt: new Date().toISOString(),
          };
          saveAuthSession(session);
          setAuthSession(session);
          handleUpdateProfile({
            ...profile,
            name:
              !profile.name.trim() ||
              profile.name.trim() === 'Muhammad' ||
              profile.name.trim() === 'Apna Hisab User'
                ? auth.displayName
                : profile.name,
            email: auth.email,
          });
        }}
        onContinueOfflineAuth={() => {
          setAgreedToPrivacyWelcome();
          setPrivacyAgreed(true);
          setOwnerSession(null);
          const session: AuthSessionRecord = {
            mode: 'offline',
            displayName: profile.name,
            signedInAt: new Date().toISOString(),
          };
          saveAuthSession(session);
          setAuthSession(session);
        }}
        onCompleteOnboarding={({ countryCode, currencyCode, currencyManuallySelected }) => {
          setAgreedToPrivacyWelcome();
          setPrivacyAgreed(true);
          handleUpdateAppSettings({
            ...appSettings,
            countryCode,
            currencyCode,
            currencyManuallySelected,
          });
          setCompletedOnboarding(true);
          setOnboardingCompleted(true);
          setSplashCompleted(true);
          if (!authSession) {
            const session: AuthSessionRecord = {
              mode: 'offline',
              displayName: profile.name,
              signedInAt: new Date().toISOString(),
            };
            saveAuthSession(session);
            setAuthSession(session);
          }
          setSubView({ type: 'none' });
          setActiveTab('home');
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#FFF8F0] text-zinc-950 lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-emerald-100 lg:bg-white lg:p-5">
        <div className="px-1 py-2">
          <ApnaLogo variant="inline" tone="dark" iconSizeClass="h-10 w-10" />
        </div>

        <nav className="mt-6 flex-1 space-y-1.5">
          <button
            type="button"
            onClick={() => selectTab('home')}
            className={`flex min-h-[46px] w-full items-center gap-3 rounded-2xl px-3.5 text-sm font-bold transition-colors ${
              activeTab === 'home' && subView.type === 'none'
                ? 'bg-emerald-50 text-[#0B7A43]'
                : 'text-zinc-600 hover:bg-emerald-50/60 hover:text-zinc-950'
            }`}
          >
            <Home className="h-5 w-5" />
            <span>{strings.navHome}</span>
          </button>

          <button
            type="button"
            onClick={() => selectTab('map')}
            className={`flex min-h-[46px] w-full items-center gap-3 rounded-2xl px-3.5 text-sm font-bold transition-colors ${
              (activeTab === 'map' && subView.type === 'none') || subView.type === 'savings_map'
                ? 'bg-emerald-50 text-[#0B7A43]'
                : 'text-zinc-600 hover:bg-emerald-50/60 hover:text-zinc-950'
            }`}
          >
            <Grid2X2 className="h-5 w-5" />
            <span>{strings.navMap}</span>
          </button>

          <button
            type="button"
            onClick={() => selectTab('business')}
            className={`flex min-h-[46px] w-full items-center gap-3 rounded-2xl px-3.5 text-sm font-bold transition-colors ${
              activeTab === 'business' && subView.type === 'none'
                ? 'bg-[#0B7A43] text-white'
                : 'text-[#0B7A43] hover:bg-emerald-50'
            }`}
          >
            <Briefcase className="h-5 w-5" />
            <span>{strings.navBusiness}</span>
          </button>

          <button
            type="button"
            onClick={() => selectTab('insights')}
            className={`flex min-h-[46px] w-full items-center gap-3 rounded-2xl px-3.5 text-sm font-bold transition-colors ${
              activeTab === 'insights' && subView.type === 'none'
                ? 'bg-emerald-50 text-[#0B7A43]'
                : 'text-zinc-600 hover:bg-emerald-50/60 hover:text-zinc-950'
            }`}
          >
            <BarChart3 className="h-5 w-5" />
            <span>{strings.navInsights}</span>
          </button>

          <button
            type="button"
            onClick={() => selectTab('profile')}
            className={`flex min-h-[46px] w-full items-center gap-3 rounded-2xl px-3.5 text-sm font-bold transition-colors ${
              activeTab === 'profile' && subView.type === 'none'
                ? 'bg-emerald-50 text-[#0B7A43]'
                : 'text-zinc-600 hover:bg-emerald-50/60 hover:text-zinc-950'
            }`}
          >
            <User className="h-5 w-5" />
            <span>{strings.navProfile}</span>
          </button>

          <div className="my-3 border-t border-emerald-100 pt-3 space-y-1">

            <button
              type="button"
              onClick={() => setSubView({ type: 'settings' })}
              className={`flex min-h-[44px] w-full items-center gap-3 rounded-2xl px-3.5 text-sm font-bold transition-colors ${
                subView.type === 'settings'
                  ? 'bg-[#FFF3E0] text-[#F97316]'
                  : 'text-zinc-600 hover:bg-orange-50/60 hover:text-zinc-950'
              }`}
            >
              <Settings className="h-5 w-5" />
              <span>{strings.navSettings}</span>
            </button>

            <button
              type="button"
              onClick={() => setSubView({ type: 'security' })}
              className={`flex min-h-[44px] w-full items-center gap-3 rounded-2xl px-3.5 text-sm font-bold transition-colors ${
                subView.type === 'security'
                  ? 'bg-emerald-50 text-[#0B7A43]'
                  : 'text-zinc-600 hover:bg-emerald-50/60 hover:text-emerald-900'
              }`}
            >
              <Lock className="h-5 w-5" />
              <span>{strings.navSecurity}</span>
            </button>

            <button
              type="button"
              onClick={() => setSubView({ type: 'reminders' })}
              className={`flex min-h-[44px] w-full items-center gap-3 rounded-2xl px-3.5 text-sm font-bold transition-colors ${
                subView.type === 'reminders'
                  ? 'bg-[#FFF3E0] text-[#F97316]'
                  : 'text-zinc-600 hover:bg-orange-50/60 hover:text-zinc-950'
              }`}
            >
              <Bell className="h-5 w-5" />
              <span>{strings.settingReminder}</span>
            </button>
          </div>
        </nav>

        <div className="border-t border-emerald-100 pt-4 text-xs font-medium text-zinc-500">
          {strings.greeting(profile.name)}
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-3.5 pb-24 pt-3.5 sm:px-6 lg:px-8 lg:pb-12 lg:pt-8">
        {encryptionErrorMsg && (
          <div
            role="alert"
            className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-bold text-red-900"
          >
            <span>{encryptionErrorMsg}</span>
            <button
              type="button"
              onClick={() => setEncryptionErrorMsg(getStorageEncryptionError())}
              className="shrink-0 rounded-lg border border-red-300 bg-white px-2.5 py-1 text-[11px] font-extrabold text-red-900"
            >
              Recheck
            </button>
          </div>
        )}
        {tamperedStorageCount > 0 && !tamperWarningDismissed && (
          <div
            role="alert"
            className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-950"
          >
            <span>
              One or more encrypted local storage records failed verification ({tamperedStorageCount}). Restore from a verified JSON backup in Profile Files if data is missing.
            </span>
            <button
              type="button"
              onClick={() => setTamperWarningDismissed(true)}
              className="shrink-0 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-extrabold text-amber-900"
            >
              Dismiss
            </button>
          </div>
        )}
        {subView.type === 'goal_details' ? (
          <GoalDetailScreen
            key={subView.goalId}
            goal={selectedGoal}
            entries={selectedGoalEntries}
            strings={strings}
            savingMoneyAvailable={savingMoneyBalance}
            onUpdateTarget={handleUpdateTarget}
            onUpdateGoalDetails={handleUpdateGoalDetails}
            onAddAmount={handleAddSaving}
            onUpdateEntry={(entryId, amount, date, notes) => {
              if (!selectedGoal) return { ok: false, error: strings.storageSaveError };
              return handleUpdateEntry(entryId, selectedGoal.id, amount, date, notes);
            }}
            onDeleteEntry={handleDeleteEntry}
            onDeleteGoal={handleDeleteGoal}
            onBack={() => setSubView({ type: 'none' })}
          />
        ) : subView.type === 'add_saving' ? (
          <AddSavingScreen
            goals={goalsWithProgress}
            businessBalance={businessSummary.currentBalance}
            strings={strings}
            onSaveAmount={({ goalId, amount, date, notes }) => {
              const res = handleAddSaving(goalId, amount, date, notes);
              if (res.ok) {
                setSubView({ type: 'none' });
                setActiveTab('home');
              }
              return res;
            }}
            onSaveBusinessEarning={(payload) => {
              const res = handleSaveBusinessSaving(payload);
              if (res.ok) {
                setSubView({ type: 'none' });
                setActiveTab('home');
              }
              return res;
            }}
            onCancel={() => setSubView({ type: 'none' })}
          />
        ) : subView.type === 'insights' ? (
          <InsightsScreen
            totalIncome={businessSummary.totalIncome}
            totalExpense={businessSummary.totalExpenses}
            thisMonthIncome={businessSummaryMonthly.totalIncome}
            thisMonthExpense={businessSummaryMonthly.totalExpenses}
            businessEntries={businessEntries}
            onBack={() => setSubView({ type: 'none' })}
          />
        ) : subView.type === 'reminders' ? (
          <RemindersScreen
            settings={reminders}
            onUpdate={handleUpdateReminders}
            onBack={() => setSubView({ type: 'none' })}
          />
        ) : subView.type === 'savings_map' ? (
          <SavingsMapScreen
            maps={savingsMaps}
            initialMapId={subView.mapId}
            soundEnabled={appSettings.soundEnabled}
            security={securitySettings}
            strings={strings}
            onSaveMaps={handleSaveMaps}
            onUpgradeSecurity={handleUpdateSecurity}
            onBack={() => setSubView({ type: 'none' })}
          />
        ) : subView.type === 'home_hisab' ? (
          <HomeHisabScreen
            entries={homeHisabEntries}
            language={appSettings.language}
            strings={strings}
            onSaveEntry={handleSaveHomeHisabEntry}
            onDeleteEntry={handleDeleteHomeHisabEntry}
            onBack={() => setSubView({ type: 'none' })}
          />
        ) : subView.type === 'settings' ? (
          <SimpleSettingsScreen
            profile={profile}
            appSettings={appSettings}
            reminders={reminders}
            strings={strings}
            initialSection={subView.section}
            storageSummary={{
              goalsCount: goals.length,
              entriesCount: entries.length,
              mapsCount: savingsMaps.length,
              businessCount: businessEntries.length,
              homeHisabCount: homeHisabEntries.length,
            }}
            onUpdateProfile={handleUpdateProfile}
            onUpdateAppSettings={handleUpdateAppSettings}
            onUpdateReminders={handleUpdateReminders}
            onSyncNow={isDemoMode ? undefined : async () => { await syncOfflineRecordsNow(ALL_SYNC_KEYS); }}
            onOpenSecurity={() => setSubView({ type: 'security' })}
            onOpenReminders={() => setSubView({ type: 'reminders' })}
            onOpenPrivacy={() => setSubView({ type: 'privacy_policy' })}
            onDataRestored={refreshAll}
            onOpenSupport={() => setSubView({ type: 'support' })}
            onSignOut={isDemoMode ? undefined : handleSignOut}
            onDeleteAccount={isDemoMode ? undefined : handleDeleteAccount}
            ownerSession={isDemoMode ? null : ownerSession}
            onOwnerSessionExpired={() => setOwnerSession(null)}
            onBack={() => setSubView({ type: 'none' })}
          />
        ) : subView.type === 'profile_files' ? (
          <ProfileFilesScreen
            appSettings={appSettings}
            goals={goalsWithProgress}
            entries={entries}
            savingsMaps={savingsMaps}
            businessEntries={businessEntries}
            loanRepayments={loanRepayments}
            homeHisabEntries={homeHisabEntries}
            initialCategory={subView.category ?? 'all'}
            isDemoMode={isDemoMode}
            strings={strings}
            onSyncNow={isDemoMode ? undefined : async () => { await syncOfflineRecordsNow(ALL_SYNC_KEYS); }}
            onDataRestored={refreshAll}
            onOpenPrivacy={() => setSubView({ type: 'privacy_policy' })}
            onOpenApprovals={() => setSubView({ type: 'approvals' })}
            onOpenSettingsData={() => setSubView({ type: 'settings', section: 'data' })}
            onBack={() => setSubView({ type: 'none' })}
          />
        ) : subView.type === 'privacy_policy' ? (
          <PrivacyPolicyScreen
            strings={strings}
            onBack={() => setSubView({ type: 'none' })}
          />
        ) : subView.type === 'security' ? (
          <SecurityPreferencesScreen
            security={securitySettings}
            userLabel={profile.name}
            strings={strings}
            onUpdateSecurity={handleUpdateSecurity}
            onBack={() => setSubView({ type: 'none' })}
          />
        ) : subView.type === 'admin_panel' ? (
          <FounderAdminPanelScreen
            goals={goalsWithProgress}
            entries={entries}
            maps={savingsMaps}
            ownerSession={isDemoMode ? null : ownerSession}
            isDemoMode={isDemoMode}
            strings={strings}
            onBack={() => setSubView({ type: 'none' })}
          />
        ) : subView.type === 'approvals' ||
          subView.type === 'rewards' ||
          subView.type === 'support' ? (
          <ApprovalsAndInfoScreen
            mode={subView.type}
            goals={goalsWithProgress}
            maps={savingsMaps}
            isDemoMode={isDemoMode}
            strings={strings}
            onOpenAdminGate={() => setSubView({ type: 'admin_panel' })}
            onBack={() => setSubView({ type: 'none' })}
          />
        ) : (
          <>
            {activeTab === 'home' && (
              <HomeScreen
                profile={profile}
                summary={summary}
                goals={goalsWithProgress}
                savingsMaps={savingsMaps}
                businessBalance={businessSummary.currentBalance}
                businessTotalExpenses={businessSummary.totalExpenses}
                businessEntriesCount={businessEntries.length}
                defaultBalanceVisible={appSettings.hideBalanceOnLaunch === false}
                homeHisabBalance={homeHisabSummary.remainingBudget}
                homeHisabTotalExpense={homeHisabSummary.totalExpense}
                homeHisabOverspending={homeHisabSummary.overspending}
                hasUnreadReminder={reminders.enabled}
                strings={strings}
                onOpenReminders={() => setSubView({ type: 'reminders' })}
                onOpenProfileDrawer={() => setDrawerOpen(true)}
                onOpenGoalDetail={(goalId) => setSubView({ type: 'goal_details', goalId })}
                onOpenHomeHisab={() => setSubView({ type: 'home_hisab' })}
                onOpenBusiness={() => selectTab('business')}
                onOpenSavingsMap={() => selectTab('map')}
              />
            )}

            {activeTab === 'map' && (
              <SavingsMapScreen
                maps={savingsMaps}
                soundEnabled={appSettings.soundEnabled}
                security={securitySettings}
                strings={strings}
                onSaveMaps={handleSaveMaps}
                onUpgradeSecurity={handleUpdateSecurity}
                onBack={() => selectTab('home')}
              />
            )}

            {activeTab === 'business' && (
              <BusinessScreen
                entries={businessEntries}
                repayments={loanRepayments}
                strings={strings}
                onSaveEntry={handleSaveBusinessEntry}
                onDeleteEntry={handleDeleteBusinessEntry}
                onAddRepayment={handleAddLoanRepayment}
                onDeleteRepayment={handleDeleteLoanRepayment}
              />
            )}

            {activeTab === 'insights' && (
              <InsightsScreen
                totalIncome={businessSummary.totalIncome}
                totalExpense={businessSummary.totalExpenses}
                thisMonthIncome={businessSummaryMonthly.totalIncome}
                thisMonthExpense={businessSummaryMonthly.totalExpenses}
                businessEntries={businessEntries}
              />
            )}

            {activeTab === 'profile' && (
              <ProfileScreen
                profile={profile}
                appSettings={appSettings}
                reminders={reminders}
                countryCode={appSettings.countryCode}
                currencyCode={appSettings.currencyCode}
                isDemoMode={isDemoMode}
                filesSummary={{
                  totalRecords:
                    goals.length +
                    entries.length +
                    savingsMaps.length +
                    businessEntries.length +
                    homeHisabEntries.length,
                }}
                strings={strings}
                onUpdateProfile={handleUpdateProfile}
                onUpdateAppSettings={handleUpdateAppSettings}
                onOpenSimpleSettings={(section) => setSubView({ type: 'settings', section })}
                onOpenProfileFiles={(category) =>
                  setSubView({ type: 'profile_files', category: category ?? 'all' })
                }
                onOpenSecurity={() => setSubView({ type: 'security' })}
                onOpenReminders={() => setSubView({ type: 'reminders' })}
                onOpenPrivacy={() => setSubView({ type: 'privacy_policy' })}
                onOpenSupport={() => setSubView({ type: 'support' })}
                onSignOut={isDemoMode ? undefined : handleSignOut}
                onDeleteAccount={isDemoMode ? undefined : handleDeleteAccount}
              />
            )}
          </>
        )}
      </main>

      {/* Offline Status Banner */}
      <OfflineIndicatorBanner message={strings.offlineBanner} />

      {/* BOTTOM NAVIGATION BAR: Exact 4 equal-width centered buttons (Home, Map, Business, Insights) */}
      <nav
        aria-label="Bottom Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-emerald-100 bg-white/95 px-2 pb-1 pt-1 backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-4 items-center justify-items-center">
          <button
            type="button"
            onClick={() => selectTab('home')}
            className={`flex min-h-[50px] w-full flex-col items-center justify-center gap-0.5 transition-colors ${
              activeTab === 'home' && subView.type === 'none'
                ? 'text-[#0B7A43]'
                : 'text-zinc-500 hover:text-zinc-900'
            }`}
          >
            <Home className="h-5 w-5" />
            <span className="text-[10px] font-bold">{strings.navHome}</span>
          </button>

          <button
            type="button"
            onClick={() => selectTab('map')}
            className={`flex min-h-[50px] w-full flex-col items-center justify-center gap-0.5 transition-colors ${
              (activeTab === 'map' && subView.type === 'none') || subView.type === 'savings_map'
                ? 'text-[#0B7A43]'
                : 'text-zinc-500 hover:text-zinc-900'
            }`}
          >
            <Grid2X2 className="h-5 w-5" />
            <span className="text-[10px] font-bold">{strings.navMap}</span>
          </button>

          <button
            type="button"
            onClick={() => selectTab('business')}
            className={`flex min-h-[50px] w-full flex-col items-center justify-center gap-0.5 transition-colors ${
              activeTab === 'business' && subView.type === 'none'
                ? 'text-[#0B7A43]'
                : 'text-zinc-500 hover:text-zinc-900'
            }`}
          >
            <Briefcase className="h-5 w-5" />
            <span className="text-[10px] font-bold">{strings.navBusiness}</span>
          </button>

          <button
            type="button"
            onClick={() => selectTab('insights')}
            className={`flex min-h-[50px] w-full flex-col items-center justify-center gap-0.5 transition-colors ${
              activeTab === 'insights' && subView.type === 'none'
                ? 'text-[#0B7A43]'
                : 'text-zinc-500 hover:text-zinc-900'
            }`}
          >
            <BarChart3 className="h-5 w-5" />
            <span className="text-[10px] font-bold">{strings.navInsights}</span>
          </button>
        </div>
      </nav>

      {/* Profile Side Navigation Drawer */}
      <ProfileDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        profile={profile}
        lang={appSettings.language}
        strings={strings}
        onChangeLanguage={handleChangeLanguage}
        onUploadPhoto={(photoDataUrl) => handleUpdateProfile({ ...profile, photoDataUrl })}
        onNavigate={handleDrawerNavigate}
      />

      {/* In-App Reminder Alert on Open & Scheduled Time */}
      {!isDemoMode && isUnlocked && !needsOnboarding && activeReminderAlert && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setActiveReminderAlert(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-[24px] border border-emerald-200 bg-white p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFF3E0] text-[#F97316]">
                  <Bell className="h-6 w-6" />
                </span>
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wide text-[#0B7A43]">
                    Apna Hisab Plus · {activeReminderAlert.time}
                  </p>
                  <h3 className="text-base font-extrabold text-zinc-950">
                    {strings.profileRemindersRow}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveReminderAlert(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
                aria-label={strings.cancel}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 rounded-2xl bg-[#E8F5E9] px-3.5 py-3 text-sm font-semibold text-zinc-800">
              {activeReminderAlert.message}
            </p>

            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                onClick={() => setActiveReminderAlert(null)}
                className="min-h-[44px] flex-1 rounded-xl bg-[#0B7A43] px-4 text-xs font-extrabold text-white shadow-xs hover:brightness-105"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4-Digit PIN & Biometric Security Lock Gate */}
      {!isDemoMode && securitySettings.pinEnabled && !isUnlocked && (
        <SecurityLockOverlay
          security={securitySettings}
          strings={strings}
          onUpgradeSecurity={handleUpdateSecurity}
          onUnlocked={() => setIsUnlocked(true)}
        />
      )}
    </div>
  );
}
