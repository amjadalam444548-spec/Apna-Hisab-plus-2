import { BusinessQuestionKey, BusinessToolType, LanguageCode } from '../types/apna';

export interface LanguageMeta {
  code: LanguageCode;
  nativeName: string;
  englishName: string;
  dir: 'rtl' | 'ltr';
}

export const SUPPORTED_LANGUAGES: LanguageMeta[] = [
  { code: 'ur', nativeName: 'اردو', englishName: 'Urdu', dir: 'rtl' },
  { code: 'en', nativeName: 'English', englishName: 'English', dir: 'ltr' },
  { code: 'ar', nativeName: 'العربية', englishName: 'Arabic', dir: 'rtl' },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi', dir: 'ltr' },
  { code: 'bn', nativeName: 'বাংলা', englishName: 'Bengali', dir: 'ltr' },
  { code: 'tr', nativeName: 'Türkçe', englishName: 'Turkish', dir: 'ltr' },
  { code: 'id', nativeName: 'Bahasa Indonesia', englishName: 'Indonesian', dir: 'ltr' },
  { code: 'ms', nativeName: 'Bahasa Melayu', englishName: 'Malay', dir: 'ltr' },
  { code: 'fr', nativeName: 'Français', englishName: 'French', dir: 'ltr' },
  { code: 'es', nativeName: 'Español', englishName: 'Spanish', dir: 'ltr' },
];

const SUPPORTED_CODES = new Set<string>(SUPPORTED_LANGUAGES.map((l) => l.code));

export function isRtlLanguage(lang: LanguageCode): boolean {
  return lang === 'ur' || lang === 'ar';
}

/**
 * Automatically detects the user's phone/browser language on first launch.
 * Matches Urdu -> 'ur', English -> 'en', Arabic -> 'ar', Hindi -> 'hi',
 * Bengali -> 'bn', Turkish -> 'tr', Indonesian -> 'id', Malay -> 'ms',
 * French -> 'fr', Spanish -> 'es'. Defaults to 'en'.
 */
export function detectDeviceLanguage(): LanguageCode {
  if (typeof navigator === 'undefined') return 'en';
  const candidates: string[] = [];
  if (Array.isArray(navigator.languages)) {
    candidates.push(...navigator.languages);
  }
  if (navigator.language) {
    candidates.push(navigator.language);
  }
  for (const raw of candidates) {
    if (!raw) continue;
    const base = raw.toLowerCase().split(/[-_]/)[0];
    if (SUPPORTED_CODES.has(base)) {
      return base as LanguageCode;
    }
  }
  return 'en';
}

export type BusinessQuestionSet = Record<BusinessQuestionKey, string>;

export interface AppStrings {
  appTitle: string;
  appTagline: string;
  appSubTagline: string;
  greeting: (name: string) => string;
  greetingSub: string;
  tapToViewBalance: string;
  tapToHideBalance: string;
  kulBachat: string;
  totalSaved: string;
  isMahine: string;
  thisMonth: string;
  aajKi: string;
  todays: string;
  whatSavingFor: string;
  whatSavingForSub: string;
  savingsMapBannerTitle: string;
  savingsMapBannerSub: string;
  openSavingsMap: string;
  homeTransparencyLine: string;
  homeTransparencyBox1: string;
  homeTransparencyBox2: string;
  homeTransparencyBox3: string;
  // Six Home Screen Tools (exact order: Business, Saving Money, Emergency, Hajj and Umrah, Education, Visit)
  homeToolBusiness: string;
  homeToolSavingMoney: string;
  homeToolEmergency: string;
  homeToolHajjUmrah: string;
  homeToolEducation: string;
  homeToolVisit: string;
  homeToolsHeading: string;
  homeToolsSubheading: string;
  // Bottom Navigation (exactly 5 buttons: Home, Map, Business, Savings, Profile — NO QR)
  navHome: string;
  navMap: string;
  navBusiness: string;
  navSavings: string;
  navProfile: string;
  navNaqsha: string;
  navBachat: string;
  navWallet: string;
  navAdd: string;
  navInsights: string;
  navSavingsMap: string;
  navSettings: string;
  navSecurity: string;
  // Business Section
  businessTitle: string;
  businessSub: string;
  businessTools: Record<BusinessToolType, { title: string; subtitle: string }>;
  businessQuestions: Record<BusinessToolType, BusinessQuestionSet>;
  businessSaveEntryBtn: string;
  businessUpdateEntryBtn: string;
  businessAddMoreInfoBtn: string;
  businessNeedOneAnswerError: string;
  businessEntrySavedMsg: string;
  businessPartialHint: string;
  businessOptionalLabel: string;
  businessTodayChip: string;
  businessPaymentCash: string;
  businessPaymentBank: string;
  businessPaymentEasyPaisa: string;
  businessPaymentJazzCash: string;
  businessSummaryIncome: string;
  businessSummaryExpense: string;
  businessSummaryProfit: string;
  businessSummaryBalance: string;
  businessSummaryLoanGiven: string;
  businessSummaryLoanTaken: string;
  businessSummaryProfitLogs: string;
  businessPeriodAll: string;
  businessPeriodDaily: string;
  businessPeriodWeekly: string;
  businessPeriodMonthly: string;
  businessSearchPlaceholder: string;
  businessHistoryTitle: string;
  businessNoEntriesMsg: string;
  businessRecordRepaymentBtn: string;
  businessRepaidLabel: string;
  businessRemainingLoanLabel: string;
  businessRepaymentAmountLabel: string;
  businessRepaymentSavedMsg: string;
  businessAutoSavedLabel: string;
  businessDeleteConfirmTitle: string;
  businessDeleteConfirmMsg: string;
  businessLiveWalletTotalLabel: string;
  // Drawer
  drawerEditProfile: string;
  drawerMyAccount: string;
  drawerViewPrivacy: string;
  drawerApprovals: string;
  drawerSavingsMap: string;
  drawerMySavings: string;
  drawerMyEarnings: string;
  drawerSecurityPrefs: string;
  drawerMore: string;
  drawerMoreInfo: string;
  drawerCustomerSupport: string;
  drawerRewards: string;
  drawerLanguageLabel: string;
  // Welcome Popup
  welcomePopupText: string;
  iAgree: string;
  viewPrivacyPolicy: string;
  // Privacy Policy
  privacyPolicyTitle: string;
  privacyPolicyUrdu: string;
  privacyPolicyEnglish: string;
  // Savings Map
  savingsMapTitle: string;
  savingsMapSub: string;
  newMapBtn: string;
  mapTitleLabel: string;
  mapTargetLabel: string;
  mapDurationLabel: string;
  generateMapBtn: string;
  totalJama: string;
  baqi: string;
  dinBaqi: string;
  targetAmountShort: string;
  tapBoxHint: string;
  lockedBoxNote: string;
  reverseBoxBtn: string;
  cancelReverseBtn: string;
  reverseConfirmTitle: string;
  reverseConfirmMsg: string;
  congratsPopup: (amount: number) => string;
  noMapsYet: string;
  // Simple Settings
  simpleSettingsTitle: string;
  settingMyName: string;
  settingMyMobile: string;
  settingLanguage: string;
  settingSound: string;
  settingReminder: string;
  settingPassword: string;
  settingSupport: string;
  morningSubah: string;
  eveningShaam: string;
  soundOn: string;
  soundOff: string;
  // Security
  securityTitle: string;
  pinLockLabel: string;
  biometricLockLabel: string;
  changePinLabel: string;
  enterPinTitle: string;
  enterPinSub: string;
  unlockWithBiometric: string;
  wrongPinError: string;
  pinMustBe4Digits: string;
  // Admin
  adminPanelTitle: string;
  founderLabel: string;
  // Forms: Target, Add Saving, Wallet, Insights, Profile
  setTargetTitle: string;
  targetAmountField: string;
  targetDateField: string;
  saveTargetBtn: string;
  targetUpdatedMsg: string;
  invalidAmountError: string;
  invalidDateError: string;
  addSavingTitle: string;
  addSavingSub: string;
  selectGoalLabel: string;
  amountRsField: string;
  dateField: string;
  noteOptionalField: string;
  saveAmountBtn: string;
  savingAddedMsg: string;
  savedHistoryTitle: string;
  noEntriesYetMsg: string;
  editSavingTitle: string;
  saveChangesBtn: string;
  goalNameLabel: string;
  dailyPlanLabel: string;
  monthlyPlanLabel: string;
  remainingLabel: string;
  completedLabel: string;
  progressLabel: string;
  walletSubtitle: string;
  goalsBreakdownTitle: string;
  allGoalsOption: string;
  insightsTitle: string;
  insightsSub: string;
  activeGoalsLabel: string;
  monthlySavingsTitle: string;
  goalWiseProgressTitle: string;
  profileBackupTitle: string;
  profileBackupSub: string;
  profileTotalSavingsRow: string;
  profileMyGoalsRow: string;
  profileBackupJsonRow: string;
  profileRestoreRow: string;
  profileSavingsMapRow: string;
  profileSettingsRow: string;
  profileSecurityPinRow: string;
  profileRemindersRow: string;
  profilePrivacyRow: string;
  profileResetRow: string;
  backupRestoreTitle: string;
  backupRestoreSub: string;
  backupJsonBtn: string;
  restoreJsonBtn: string;
  resetAllDataBtn: string;
  // Public Sharing & Offline
  shareAppBtn: string;
  shareLinkCopied: string;
  shareLinkCopyFallback: string;
  demoModeBanner: string;
  offlineBanner: string;
  installAppBtn: string;
  offlineSyncLabel: string;
  offlineSyncedStatus: string;
  // Dashboard & Saving Withdraw
  totalSpent: string;
  cashInHandLabel: string;
  withdrawSavingBtn: string;
  withdrawSavedMsg: string;
  withdrawExceedsSavedError: string;
  // Custom Goals & Today's Saving
  myGoalsTitle: string;
  myGoalsSub: string;
  todaysSavingLabel: string;
  todaysSavingAmountField: string;
  previousSavedLabel: string;
  newTotalSavedLabel: string;
  confirmSavingBtn: string;
  statusActiveLabel: string;
  statusPausedLabel: string;
  statusCompletedLabel: string;
  pauseGoalBtn: string;
  resumeGoalBtn: string;
  markCompletedBtn: string;
  editGoalDetailsTitle: string;
  allocateFromSavingMoneyLabel: string;
  insufficientSavingMoneyError: string;
  deleteGoalConfirmTitle: string;
  deleteGoalConfirmMsg: string;
  goalNameRequiredError: string;
  goalTargetRequiredError: string;
  // Premium Onboarding (Splash, Google Auth, Country, Auto Currency)
  onboardingTrustedSubtitle: string;
  onboardingSignInTitle: string;
  onboardingSignInSub: string;
  onboardingContinueGoogle: string;
  onboardingGoogleNotConfiguredTitle: string;
  onboardingGoogleNotConfiguredMsg: string;
  onboardingGooglePasswordNotice: string;
  onboardingForgotGooglePassword: string;
  onboardingContinueOffline: string;
  onboardingContinueHomeOffline: string;
  onboardingChangeRegion: string;
  onboardingChooseCountryTitle: string;
  onboardingChooseCountrySub: string;
  onboardingContinueToCurrency: string;
  onboardingYourCurrencyTitle: string;
  onboardingYourCurrencyMsg: string;
  onboardingSelectedCountryLabel: string;
  onboardingCurrencyNameLabel: string;
  onboardingCurrencyCodeLabel: string;
  onboardingCurrencySymbolLabel: string;
  onboardingCurrencyProfileHint: string;
  onboardingConfirmAndEnter: string;
  onboardingPrivacyNoticePrefix: string;
  storageSaveError: string;
  transferBadgeLabel: string;
  // Common
  save: string;
  cancel: string;
  back: string;
  close: string;
  deleteLabel: string;
  editLabel: string;
}
