import { LanguageCode } from '../types/apna';

export interface ProfileSettingsLocaleStrings {
  profileTitle: string;
  editProfile: string;
  changePhoto: string;
  removePhoto: string;
  personalInfo: string;
  personalInfoSub: string;
  accountSettings: string;
  accountSettingsSub: string;
  securityPrivacy: string;
  securityPrivacySub: string;
  languageSettings: string;
  countryCurrency: string;
  chooseCountry: string;
  currency: string;
  notifications: string;
  notificationsSub: string;
  appPreferences: string;
  appPreferencesSub: string;
  helpSupport: string;
  helpSupportSub: string;
  shareApp: string;
  shareAppSub: string;
  aboutApp: string;
  aboutAppSub: string;
  signOutTitle: string;
  signOutSub: string;
  // Settings 4 Group Headers
  sectionAccount: string;
  sectionPreferences: string;
  sectionSecurityPrivacy: string;
  sectionSupport: string;
  // Individual Settings Rows & Hints
  appearance: string;
  appearanceSub: string;
  textSizeLabel: string;
  textSizeStandard: string;
  textSizeComfortable: string;
  hideBalanceLabel: string;
  hideBalanceSub: string;
  privacySettings: string;
  privacySettingsSub: string;
  accountSecurity: string;
  accountSecuritySub: string;
  dataStorage: string;
  dataStorageSub: string;
  helpCenter: string;
  helpCenterSub: string;
  contactSupport: string;
  contactSupportSub: string;
  currencyNoConversionNote: string;
  suggestedCurrencyPrefix: string;
  useSuggestedBtn: string;
  countryIndependentNote: string;
  openFullScheduleBtn: string;
  exportBackupBtn: string;
  restoreBackupBtn: string;
  syncNowBtn: string;
  storedRecordsSummary: (goals: number, entries: number, maps: number, biz: number) => string;
  aboutDescription: string;
  versionLabel: string;
  packageLabel: string;
  backupRestoredMsg: (count: number) => string;
  backupDownloadedMsg: string;
  emailFieldLabel: string;
  mobileFieldLabel: string;
  nameFieldLabel: string;
  profileSavedMsg: string;
  appUpdateManagement: string;
  appUpdateManagementSub: string;
  ownerVerifiedBadge: string;
  backupConfirmTitle: string;
  backupConfirmBtn: string;
  deleteAccountTitle: string;
  deleteAccountSub: string;
  deleteAccountBtn: string;
  deleteAccountOnlyBtn: string;
  deleteAccountAndDataBtn: string;
  deleteAccountConfirmTitle: string;
  deleteAccountConfirmMsg: string;
  deleteAccountDoneMsg: string;
  // Profile Files Section
  profileFilesTitle: string;
  profileFilesSub: string;
  filesTabAll: string;
  filesTabBackups: string;
  filesTabStatements: string;
  filesTabLegal: string;
  filesSearchPlaceholder: string;
  filesCategoryBackups: string;
  filesCategoryStatements: string;
  filesCategoryLegal: string;
  filesExportCsvBtn: string;
  filesExportJsonBtn: string;
  filesPreviewBtn: string;
  filesClosePreviewBtn: string;
  filesLocalMirrorTitle: string;
  filesVaultStatusLabel: string;
  filesDeletedPolicyTitle: string;
}

const EN_PS: ProfileSettingsLocaleStrings = {
  profileTitle: 'Profile',
  editProfile: 'Edit Profile',
  changePhoto: 'Change Photo',
  removePhoto: 'Remove',
  personalInfo: 'Personal Information',
  personalInfoSub: 'Name, email, mobile number & photo',
  accountSettings: 'Account Settings',
  accountSettingsSub: 'Manage region, currency & language',
  securityPrivacy: 'Security & Privacy',
  securityPrivacySub: 'PIN lock, biometrics & privacy consent',
  languageSettings: 'Language Settings',
  countryCurrency: 'Country & Currency Settings',
  chooseCountry: 'Choose Your Country',
  currency: 'Currency',
  notifications: 'Notifications',
  notificationsSub: 'In-app & supported browser reminders',
  appPreferences: 'App Preferences',
  appPreferencesSub: 'Sound effects, text scale & balance privacy',
  helpSupport: 'Help & Support',
  helpSupportSub: 'User guide, FAQs & contact support',
  shareApp: 'Share Apna Hisab Plus',
  shareAppSub: 'Invite family or friends to track savings',
  aboutApp: 'About Apna Hisab Plus',
  aboutAppSub: 'Version 1.2.0 · Offline-First FinTech Ledger',
  signOutTitle: 'Sign Out / Switch Account',
  signOutSub: 'Keeps all saved balances and history safe',
  sectionAccount: 'ACCOUNT',
  sectionPreferences: 'PREFERENCES',
  sectionSecurityPrivacy: 'SECURITY & PRIVACY',
  sectionSupport: 'SUPPORT',
  appearance: 'Appearance',
  appearanceSub: 'Text scale & home balance visibility',
  textSizeLabel: 'Display Text Size',
  textSizeStandard: 'Standard',
  textSizeComfortable: 'Comfortable Large',
  hideBalanceLabel: 'Mask Home Balance on Open',
  hideBalanceSub: 'Tap eye icon on Home anytime to reveal balances',
  privacySettings: 'Privacy Settings',
  privacySettingsSub: 'View data policy, local storage & Google Auth details',
  accountSecurity: 'Account Security',
  accountSecuritySub: '4-Digit PIN lock & device biometrics',
  dataStorage: 'Data & Storage',
  dataStorageSub: 'Local IndexedDB mirror, JSON backup & restore',
  helpCenter: 'Help Center',
  helpCenterSub: 'Quick tips for goals, maps & business ledger',
  contactSupport: 'Contact Support',
  contactSupportSub: 'Guidance & backup assistance',
  currencyNoConversionNote:
    'Display preference only — saved numeric balances and reports are never converted or altered.',
  suggestedCurrencyPrefix: 'Suggested for',
  useSuggestedBtn: 'Use',
  countryIndependentNote:
    'Country and currency work independently. Changing your country never changes your active currency or manual language.',
  openFullScheduleBtn: 'Open Full Reminder Schedule',
  exportBackupBtn: 'Export JSON Backup',
  restoreBackupBtn: 'Restore JSON Backup',
  syncNowBtn: 'Mirror Local Storage',
  storedRecordsSummary: (goals, entries, maps, biz) =>
    `${goals} goals · ${entries} entries · ${maps} maps · ${biz} business logs`,
  aboutDescription:
    'Apna Hisab Plus is an offline-first personal savings, budgeting, and business accounting companion built with full privacy control.',
  versionLabel: 'Version',
  packageLabel: 'Package ID',
  backupRestoredMsg: (count) => `Backup restored safely (${count} records)!`,
  backupDownloadedMsg: 'Backup JSON file downloaded!',
  emailFieldLabel: 'Email Address',
  mobileFieldLabel: 'Mobile Number',
  nameFieldLabel: 'Full Name',
  profileSavedMsg: 'Profile updated safely!',
  appUpdateManagement: 'App Update Management',
  appUpdateManagementSub: 'Manage & publish verified Apna Hisab Plus releases',
  ownerVerifiedBadge: 'Verified Owner',
  backupConfirmTitle: 'Confirm Backup Restore',
  backupConfirmBtn: 'Restore & Replace',
  deleteAccountTitle: 'Delete Account & Data',
  deleteAccountSub: 'Remove local account session or permanently wipe all device records',
  deleteAccountBtn: 'Delete Account',
  deleteAccountOnlyBtn: 'Remove Account Sign-In Only (Keep Records)',
  deleteAccountAndDataBtn: 'Delete Account & Wipe All Device Data',
  deleteAccountConfirmTitle: 'Delete Account & Local Data?',
  deleteAccountConfirmMsg:
    'Choose whether to remove only your account sign-in/credentials on this device, or permanently erase all financial goals, savings, business logs, and backups from this device.',
  deleteAccountDoneMsg: 'Account data removed safely from this device.',
  profileFilesTitle: 'Profile Files & Records',
  profileFilesSub: 'Backups, financial statements & legal documents',
  filesTabAll: 'All Files',
  filesTabBackups: 'Backups',
  filesTabStatements: 'Statements',
  filesTabLegal: 'Legal',
  filesSearchPlaceholder: 'Search backups, statements, or policies...',
  filesCategoryBackups: 'Backups & Local Recovery',
  filesCategoryStatements: 'Financial Statements',
  filesCategoryLegal: 'Legal & Privacy Records',
  filesExportCsvBtn: 'Export CSV',
  filesExportJsonBtn: 'Export JSON',
  filesPreviewBtn: 'Preview',
  filesClosePreviewBtn: 'Close Preview',
  filesLocalMirrorTitle: 'Local Storage Mirror Snapshot',
  filesVaultStatusLabel: 'Vault Encryption',
  filesDeletedPolicyTitle: 'Account & Data Deletion Policy',
};

const UR_PS: ProfileSettingsLocaleStrings = {
  profileTitle: 'پروفائل',
  editProfile: 'پروفائل میں ترمیم',
  changePhoto: 'تصویر تبدیل کریں',
  removePhoto: 'ہٹائیں',
  personalInfo: 'ذاتی معلومات',
  personalInfoSub: 'نام، ای میل، موبائل نمبر اور تصویر',
  accountSettings: 'اکاؤنٹ سیٹنگز',
  accountSettingsSub: 'ملک، کرنسی اور زبان کا انتظام کریں',
  securityPrivacy: 'سیکیورٹی اور پرائیویسی',
  securityPrivacySub: '4 ہندسوں کا پن، بائیومیٹرک اور پرائیویسی',
  languageSettings: 'زبان کی سیٹنگز',
  countryCurrency: 'ملک اور کرنسی کی سیٹنگز',
  chooseCountry: 'اپنا ملک منتخب کریں',
  currency: 'کرنسی',
  notifications: 'نوٹیفکیشنز',
  notificationsSub: 'روزانہ، ہفتہ وار یا ماہانہ بچت یاددہانی',
  appPreferences: 'ایپ ترجیحات',
  appPreferencesSub: 'آواز، ٹیکسٹ سائز اور بیلنس پرائیویسی',
  helpSupport: 'مدد اور سپورٹ',
  helpSupportSub: 'رہنمائی، سوالات اور سپورٹ رابطہ',
  shareApp: 'Apna Hisab Plus شیئر کریں',
  shareAppSub: 'دوستوں اور خاندان کو دعوت دیں',
  aboutApp: 'Apna Hisab Plus کے بارے میں',
  aboutAppSub: 'ورژن 1.2.0 · آف لائن مالیاتی کھاتہ',
  signOutTitle: 'سائن آؤٹ / اکاؤنٹ تبدیل کریں',
  signOutSub: 'تمام محفوظ بیلنس اور ریکارڈ محفوظ رہتے ہیں',
  sectionAccount: 'اکاؤنٹ',
  sectionPreferences: 'ترجیحات',
  sectionSecurityPrivacy: 'سیکیورٹی اور پرائیویسی',
  sectionSupport: 'سپورٹ',
  appearance: 'ظاہری شکل',
  appearanceSub: 'ٹیکسٹ سائز اور ہوم بیلنس پرائیویسی',
  textSizeLabel: 'ڈسپلے ٹیکسٹ سائز',
  textSizeStandard: 'معیاری',
  textSizeComfortable: 'بڑا اور واضح',
  hideBalanceLabel: 'ایپ کھولتے وقت بیلنس چھپائیں',
  hideBalanceSub: 'بیلنس دیکھنے کے لیے ہوم پر آنکھ کا آئیکن دبائیں',
  privacySettings: 'پرائیویسی سیٹنگز',
  privacySettingsSub: 'ڈیٹا پالیسی، مقامی اسٹوریج اور گوگل لاگ ان دیکھیں',
  accountSecurity: 'اکاؤنٹ سیکیورٹی',
  accountSecuritySub: '4 ہندسوں کا پن لاک اور فنگرپرنٹ',
  dataStorage: 'ڈیٹا اور اسٹوریج',
  dataStorageSub: 'مقامی IndexedDB بیک اپ، JSON ایکسپورٹ اور بحالی',
  helpCenter: 'ہیلپ سینٹر',
  helpCenterSub: 'مقاصد، نقشہ اور کاروباری کھاتہ کی رہنمائی',
  contactSupport: 'سپورٹ سے رابطہ کریں',
  contactSupportSub: 'رہنمائی اور بیک اپ مدد',
  currencyNoConversionNote:
    'صرف ڈسپلے کرنسی کی ترجیح — آپ کی محفوظ شدہ اصل رقوم اور بیلنس تبدیل یا کنورٹ نہیں ہوتے۔',
  suggestedCurrencyPrefix: 'تجویز کردہ برائے',
  useSuggestedBtn: 'منتخب کریں',
  countryIndependentNote:
    'ملک اور کرنسی الگ الگ کام کرتے ہیں۔ ملک بدلنے سے آپ کی منتخب کرنسی یا زبان خودکار نہیں بدلتی۔',
  openFullScheduleBtn: 'مکمل یاددہانی شیڈول کھولیں',
  exportBackupBtn: 'JSON بیک اپ محفوظ کریں',
  restoreBackupBtn: 'JSON بیک اپ بحال کریں',
  syncNowBtn: 'مقامی بیک اپ محفوظ کریں',
  storedRecordsSummary: (goals, entries, maps, biz) =>
    `${goals} مقاصد · ${entries} اندراجات · ${maps} نقشے · ${biz} کاروباری ریکارڈ`,
  aboutDescription:
    'Apna Hisab Plus مکمل پرائیویسی کے ساتھ ذاتی بچت، بجٹ اور کاروباری حساب کا آف لائن ساتھی ہے۔',
  versionLabel: 'ورژن',
  packageLabel: 'پیکج آئی ڈی',
  backupRestoredMsg: (count) => `بیک اپ کامیابی سے بحال ہو گیا (${count} ریکارڈ)!`,
  backupDownloadedMsg: 'بیک اپ JSON فائل ڈاؤن لوڈ ہو گئی!',
  emailFieldLabel: 'ای میل پتہ',
  mobileFieldLabel: 'موبائل نمبر',
  nameFieldLabel: 'پورا نام',
  profileSavedMsg: 'پروفائل کامیابی سے محفوظ ہو گئی!',
  appUpdateManagement: 'ایپ اپڈیٹ مینجمنٹ',
  appUpdateManagementSub: 'تصدیق شدہ Apna Hisab Plus اپڈیٹس شائع اور منظم کریں',
  ownerVerifiedBadge: 'تصدیق شدہ اونر',
  backupConfirmTitle: 'بیک اپ بحال کرنے کی تصدیق',
  backupConfirmBtn: 'بحال کریں',
  deleteAccountTitle: 'اکاؤنٹ اور ڈیٹا حذف کریں',
  deleteAccountSub: 'مقامی اکاؤنٹ ہٹائیں یا اس ڈیوائس سے تمام ڈیٹا مستقل حذف کریں',
  deleteAccountBtn: 'اکاؤنٹ حذف کریں',
  deleteAccountOnlyBtn: 'صرف اکاؤنٹ سائن ان ہٹائیں (ریکارڈ محفوظ رکھیں)',
  deleteAccountAndDataBtn: 'اکاؤنٹ اور تمام ڈیٹا مستقل حذف کریں',
  deleteAccountConfirmTitle: 'اکاؤنٹ اور ڈیٹا حذف کریں؟',
  deleteAccountConfirmMsg:
    'منتخب کریں کہ آیا آپ صرف اس ڈیوائس سے اپنا سائن ان اکاؤنٹ ہٹانا چاہتے ہیں یا تمام مالی مقاصد، بچت اور کاروباری ریکارڈ مستقل طور پر حذف کرنا چاہتے ہیں۔',
  deleteAccountDoneMsg: 'اکاؤنٹ کی معلومات اس ڈیوائس سے محفوظ طریقے سے حذف کر دی گئیں۔',
  profileFilesTitle: 'پروفائل فائلز اور ریکارڈز',
  profileFilesSub: 'بیک اپ فائلیں، مالیاتی اسٹیٹمنٹس اور قانونی دستاویزات',
  filesTabAll: 'تمام فائلیں',
  filesTabBackups: 'بیک اپ',
  filesTabStatements: 'اسٹیٹمنٹس',
  filesTabLegal: 'قانونی ریکارڈ',
  filesSearchPlaceholder: 'بیک اپ، اسٹیٹمنٹس یا پالیسی تلاش کریں...',
  filesCategoryBackups: 'بیک اپ اور مقامی ریکوری',
  filesCategoryStatements: 'مالیاتی اسٹیٹمنٹس اور رپورٹس',
  filesCategoryLegal: 'قانونی اور پرائیویسی ریکارڈز',
  filesExportCsvBtn: 'CSV ڈاؤن لوڈ',
  filesExportJsonBtn: 'JSON ڈاؤن لوڈ',
  filesPreviewBtn: 'دیکھیں',
  filesClosePreviewBtn: 'بند کریں',
  filesLocalMirrorTitle: 'مقامی اسٹوریج مرر اسنیپ شاٹ',
  filesVaultStatusLabel: 'والٹ انکرپشن',
  filesDeletedPolicyTitle: 'اکاؤنٹ اور ڈیٹا حذف کرنے کی پالیسی',
};

const AR_PS: ProfileSettingsLocaleStrings = {
  ...EN_PS,
  profileTitle: 'الملف الشخصي',
  editProfile: 'تعديل الملف الشخصي',
  changePhoto: 'تغيير الصورة',
  removePhoto: 'إزالة',
  personalInfo: 'المعلومات الشخصية',
  personalInfoSub: 'الاسم والبريد الإلكتروني ورقم الهاتف والصورة',
  accountSettings: 'إعدادات الحساب',
  accountSettingsSub: 'إدارة البلد والعملة واللغة',
  securityPrivacy: 'الأمان والخصوصية',
  securityPrivacySub: 'رمز PIN والمصادقة البيومترية والخصوصية',
  languageSettings: 'إعدادات اللغة',
  countryCurrency: 'إعدادات البلد والعملة',
  chooseCountry: 'اختر بلدك',
  currency: 'العملة',
  notifications: 'الإشعارات',
  notificationsSub: 'تذكيرات الادخار داخل التطبيق',
  appPreferences: 'تفضيلات التطبيق',
  appPreferencesSub: 'الصوت وحجم النص وإخفاء الرصيد',
  helpSupport: 'المساعدة والدعم',
  helpSupportSub: 'دليل الاستخدام والأسئلة الشائعة والتواصل',
  shareApp: 'مشاركة Apna Hisab Plus',
  shareAppSub: 'ادعُ العائلة والأصدقاء لمتابعة مدخراتهم',
  aboutApp: 'حول Apna Hisab Plus',
  aboutAppSub: 'الإصدار 1.2.0 · سجل مالي محلي',
  signOutTitle: 'تسجيل الخروج / تبديل الحساب',
  signOutSub: 'يحافظ على جميع الأرصدة والسجلات المحفوظة بأمان',
  sectionAccount: 'الحساب',
  sectionPreferences: 'التفضيلات',
  sectionSecurityPrivacy: 'الأمان والخصوصية',
  sectionSupport: 'الدعم',
  appearance: 'المظهر',
  appearanceSub: 'حجم النص وإظهار الرصيد في الرئيسية',
  textSizeLabel: 'حجم خط العرض',
  textSizeStandard: 'قياسي',
  textSizeComfortable: 'كبير ومريح',
  hideBalanceLabel: 'إخفاء الرصيد عند فتح التطبيق',
  hideBalanceSub: 'اضغط أيقونة العين في الرئيسية لإظهار الأرصدة',
  privacySettings: 'إعدادات الخصوصية',
  privacySettingsSub: 'عرض سياسة البيانات وموافقة السجل المحلي',
  accountSecurity: 'أمان الحساب',
  accountSecuritySub: 'قفل PIN من 4 أرقام والبصمة',
  dataStorage: 'البيانات والتخزين',
  dataStorageSub: 'مزامنة محلية وتصدير واستعادة النسخ الاحتياطي',
  helpCenter: 'مركز المساعدة',
  helpCenterSub: 'نصائح سريعة للأهداف وخرائط الادخار والأعمال',
  contactSupport: 'تواصل مع الدعم',
  contactSupportSub: 'إرشادات ومساعدة النسخ الاحتياطي',
  currencyNoConversionNote:
    'تفضيل عرض فقط — الأرصدة والأرقام المحفوظة لا يتم تحويلها أو تعديلها أبداً.',
  suggestedCurrencyPrefix: 'المقترح لـ',
  useSuggestedBtn: 'استخدام',
  countryIndependentNote:
    'اختيار البلد والعملة مستقلان تماماً ولا يغير اختيار البلد عملتك أو لغتك المختارة تلقائياً.',
  openFullScheduleBtn: 'فتح جدول التذكيرات الكامل',
  exportBackupBtn: 'تصدير نسخة JSON',
  restoreBackupBtn: 'استعادة نسخة JSON',
  syncNowBtn: 'نسخ محلي احتياطي',
  versionLabel: 'الإصدار',
  packageLabel: 'معرّف الحزمة',
  emailFieldLabel: 'البريد الإلكتروني',
  mobileFieldLabel: 'رقم الجوال',
  nameFieldLabel: 'الاسم الكامل',
  profileSavedMsg: 'تم تحديث الملف الشخصي بنجاح!',
  deleteAccountTitle: 'حذف الحساب والبيانات',
  deleteAccountSub: 'إزالة تسجيل الدخول أو مسح جميع السجلات نهائياً من هذا الجهاز',
  deleteAccountBtn: 'حذف الحساب',
  deleteAccountOnlyBtn: 'إزالة تسجيل الدخول فقط (الاحتفاظ بالسجلات)',
  deleteAccountAndDataBtn: 'حذف الحساب ومسح جميع بيانات الجهاز',
  deleteAccountConfirmTitle: 'حذف الحساب والبيانات المحلية؟',
  deleteAccountDoneMsg: 'تمت إزالة بيانات الحساب بأمان من هذا الجهاز.',
  profileFilesTitle: 'ملفات الحساب والسجلات',
  profileFilesSub: 'النسخ الاحتياطية والكشوفات المالية والوثائق القانونية',
  filesTabAll: 'الكل',
  filesTabBackups: 'النسخ الاحتياطية',
  filesTabStatements: 'الكشوفات',
  filesTabLegal: 'السجلات القانونية',
  filesSearchPlaceholder: 'ابحث في النسخ الاحتياطية والكشوفات...',
  filesCategoryBackups: 'النسخ الاحتياطية والاستعادة المحلية',
  filesCategoryStatements: 'الكشوفات والتقارير المالية',
  filesCategoryLegal: 'وثائق الخصوصية والموافقات',
  filesExportCsvBtn: 'تصدير CSV',
  filesExportJsonBtn: 'تصدير JSON',
  filesPreviewBtn: 'معاينة',
  filesClosePreviewBtn: 'إغلاق المعاينة',
  filesLocalMirrorTitle: 'نسخة التخزين المحلي',
  filesVaultStatusLabel: 'تشفير الخزنة',
  filesDeletedPolicyTitle: 'سياسة حذف الحساب والبيانات',
};

const HI_PS: ProfileSettingsLocaleStrings = {
  ...EN_PS,
  profileTitle: 'प्रोफ़ाइल',
  editProfile: 'प्रोफ़ाइल संपादित करें',
  personalInfo: 'व्यक्तिगत जानकारी',
  accountSettings: 'खाता सेटिंग्स',
  securityPrivacy: 'सुरक्षा और गोपनीयता',
  languageSettings: 'भाषा सेटिंग्स',
  countryCurrency: 'देश और मुद्रा सेटिंग्स',
  chooseCountry: 'अपना देश चुनें',
  currency: 'मुद्रा',
  notifications: 'सूचनाएं',
  appPreferences: 'ऐप प्राथमिकताएं',
  helpSupport: 'सहायता और समर्थन',
  shareApp: 'Apna Hisab Plus साझा करें',
  aboutApp: 'Apna Hisab Plus के बारे में',
  sectionAccount: 'खाता',
  sectionPreferences: 'प्राथमिकताएं',
  sectionSecurityPrivacy: 'सुरक्षा और गोपनीयता',
  sectionSupport: 'सहायता',
  appearance: 'दिखावट',
  privacySettings: 'गोपनीयता सेटिंग्स',
  accountSecurity: 'खाता सुरक्षा',
  dataStorage: 'डेटा और स्टोरेज',
  helpCenter: 'सहायता केंद्र',
  contactSupport: 'सपोर्ट से संपर्क करें',
};

const BN_PS: ProfileSettingsLocaleStrings = {
  ...EN_PS,
  profileTitle: 'প্রোফাইল',
  editProfile: 'প্রোফাইল সম্পাদনা করুন',
  personalInfo: 'ব্যক্তিগত তথ্য',
  accountSettings: 'অ্যাকাউন্ট সেটিংস',
  securityPrivacy: 'নিরাপত্তা ও গোপনীয়তা',
  languageSettings: 'ভাষা সেটিংস',
  countryCurrency: 'দেশ ও মুদ্রা সেটিংস',
  chooseCountry: 'আপনার দেশ বেছে নিন',
  currency: 'মুদ্রা',
  notifications: 'বিজ্ঞপ্তি',
  appPreferences: 'অ্যাপ পছন্দসমূহ',
  helpSupport: 'সহায়তা ও সাপোর্ট',
  shareApp: 'Apna Hisab Plus শেয়ার করুন',
  aboutApp: 'Apna Hisab Plus সম্পর্কে',
  sectionAccount: 'অ্যাকাউন্ট',
  sectionPreferences: 'পছন্দসমূহ',
  sectionSecurityPrivacy: 'নিরাপত্তা ও গোপনীয়তা',
  sectionSupport: 'সহায়তা',
  appearance: 'চেহারা',
  privacySettings: 'গোপনীয়তা সেটিংস',
  accountSecurity: 'অ্যাকাউন্ট নিরাপত্তা',
  dataStorage: 'ডেটা ও স্টোরেজ',
  helpCenter: 'সহায়তা কেন্দ্র',
  contactSupport: 'সাপোর্টে যোগাযোগ করুন',
};

const TR_PS: ProfileSettingsLocaleStrings = {
  ...EN_PS,
  profileTitle: 'Profil',
  editProfile: 'Profili Düzenle',
  personalInfo: 'Kişisel Bilgiler',
  accountSettings: 'Hesap Ayarları',
  securityPrivacy: 'Güvenlik ve Gizlilik',
  languageSettings: 'Dil Ayarları',
  countryCurrency: 'Ülke ve Para Birimi',
  chooseCountry: 'Ülkenizi Seçin',
  currency: 'Para Birimi',
  notifications: 'Bildirimler',
  appPreferences: 'Uygulama Tercihleri',
  helpSupport: 'Yardım ve Destek',
  shareApp: 'Apna Hisab Plus Paylaş',
  aboutApp: 'Apna Hisab Plus Hakkında',
  sectionAccount: 'HESAP',
  sectionPreferences: 'TERCİHLER',
  sectionSecurityPrivacy: 'GÜVENLİK VE GİZLİLİK',
  sectionSupport: 'DESTEK',
  appearance: 'Görünüm',
  privacySettings: 'Gizlilik Ayarları',
  accountSecurity: 'Hesap Güvenliği',
  dataStorage: 'Veri ve Depolama',
  helpCenter: 'Yardım Merkezi',
  contactSupport: 'Desteğe Başvur',
};

const ID_PS: ProfileSettingsLocaleStrings = {
  ...EN_PS,
  profileTitle: 'Profil',
  editProfile: 'Edit Profil',
  personalInfo: 'Informasi Pribadi',
  accountSettings: 'Pengaturan Akun',
  securityPrivacy: 'Keamanan & Privasi',
  languageSettings: 'Pengaturan Bahasa',
  countryCurrency: 'Negara & Mata Uang',
  chooseCountry: 'Pilih Negara Anda',
  currency: 'Mata Uang',
  notifications: 'Notifikasi',
  appPreferences: 'Preferensi Aplikasi',
  helpSupport: 'Bantuan & Dukungan',
  shareApp: 'Bagikan Apna Hisab Plus',
  aboutApp: 'Tentang Apna Hisab Plus',
  sectionAccount: 'AKUN',
  sectionPreferences: 'PREFERENSI',
  sectionSecurityPrivacy: 'KEAMANAN & PRIVASI',
  sectionSupport: 'DUKUNGAN',
  appearance: 'Tampilan',
  privacySettings: 'Pengaturan Privasi',
  accountSecurity: 'Keamanan Akun',
  dataStorage: 'Data & Penyimpanan',
  helpCenter: 'Pusat Bantuan',
  contactSupport: 'Hubungi Dukungan',
};

const MS_PS: ProfileSettingsLocaleStrings = {
  ...EN_PS,
  profileTitle: 'Profil',
  editProfile: 'Sunting Profil',
  personalInfo: 'Maklumat Peribadi',
  accountSettings: 'Tetapan Akaun',
  securityPrivacy: 'Keselamatan & Privasi',
  languageSettings: 'Tetapan Bahasa',
  countryCurrency: 'Negara & Mata Wang',
  chooseCountry: 'Pilih Negara Anda',
  currency: 'Mata Wang',
  notifications: 'Pemberitahuan',
  appPreferences: 'Keutamaan Aplikasi',
  helpSupport: 'Bantuan & Sokongan',
  shareApp: 'Kongsi Apna Hisab Plus',
  aboutApp: 'Tentang Apna Hisab Plus',
  sectionAccount: 'AKAUN',
  sectionPreferences: 'KEUTAMAAN',
  sectionSecurityPrivacy: 'KESELAMATAN & PRIVASI',
  sectionSupport: 'SOKONGAN',
  appearance: 'Penampilan',
  privacySettings: 'Tetapan Privasi',
  accountSecurity: 'Keselamatan Akaun',
  dataStorage: 'Data & Storan',
  helpCenter: 'Pusat Bantuan',
  contactSupport: 'Hubungi Sokongan',
};

const FR_PS: ProfileSettingsLocaleStrings = {
  ...EN_PS,
  profileTitle: 'Profil',
  editProfile: 'Modifier le profil',
  personalInfo: 'Informations personnelles',
  accountSettings: 'Paramètres du compte',
  securityPrivacy: 'Sécurité et confidentialité',
  languageSettings: 'Paramètres de langue',
  countryCurrency: 'Pays et devise',
  chooseCountry: 'Choisissez votre pays',
  currency: 'Devise',
  notifications: 'Notifications',
  appPreferences: "Préférences de l'application",
  helpSupport: 'Aide et support',
  shareApp: 'Partager Apna Hisab Plus',
  aboutApp: 'À propos de Apna Hisab Plus',
  sectionAccount: 'COMPTE',
  sectionPreferences: 'PRÉFÉRENCES',
  sectionSecurityPrivacy: 'SÉCURITÉ ET CONFIDENTIALITÉ',
  sectionSupport: 'SUPPORT',
  appearance: 'Apparence',
  privacySettings: 'Paramètres de confidentialité',
  accountSecurity: 'Sécurité du compte',
  dataStorage: 'Données et stockage',
  helpCenter: "Centre d'aide",
  contactSupport: 'Contacter le support',
};

const ES_PS: ProfileSettingsLocaleStrings = {
  ...EN_PS,
  profileTitle: 'Perfil',
  editProfile: 'Editar perfil',
  personalInfo: 'Información personal',
  accountSettings: 'Configuración de la cuenta',
  securityPrivacy: 'Seguridad y privacidad',
  languageSettings: 'Configuración de idioma',
  countryCurrency: 'País y moneda',
  chooseCountry: 'Elige tu país',
  currency: 'Moneda',
  notifications: 'Notificaciones',
  appPreferences: 'Preferencias de la aplicación',
  helpSupport: 'Ayuda y soporte',
  shareApp: 'Compartir Apna Hisab Plus',
  aboutApp: 'Acerca de Apna Hisab Plus',
  sectionAccount: 'CUENTA',
  sectionPreferences: 'PREFERENCIAS',
  sectionSecurityPrivacy: 'SEGURIDAD Y PRIVACIDAD',
  sectionSupport: 'SOPORTE',
  appearance: 'Apariencia',
  privacySettings: 'Configuración de privacidad',
  accountSecurity: 'Seguridad de la cuenta',
  dataStorage: 'Datos y almacenamiento',
  helpCenter: 'Centro de ayuda',
  contactSupport: 'Contactar soporte',
};

const PROFILE_SETTINGS_LOCALES: Record<LanguageCode, ProfileSettingsLocaleStrings> = {
  en: EN_PS,
  ur: UR_PS,
  ar: AR_PS,
  hi: HI_PS,
  bn: BN_PS,
  tr: TR_PS,
  id: ID_PS,
  ms: MS_PS,
  fr: FR_PS,
  es: ES_PS,
};

export function getProfileSettingsStrings(lang: LanguageCode): ProfileSettingsLocaleStrings {
  return PROFILE_SETTINGS_LOCALES[lang] ?? EN_PS;
}
