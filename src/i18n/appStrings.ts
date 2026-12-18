import { LanguageCode } from '../types/apna';
import { ar } from './locales/ar';
import { en } from './locales/en';
import { es, fr } from './locales/fr_es';
import { bn, hi } from './locales/hi_bn';
import { id, ms, tr } from './locales/tr_id_ms';
import { ur } from './locales/ur';
import { AppStrings, detectDeviceLanguage, isRtlLanguage, SUPPORTED_LANGUAGES } from './types';

export type { AppStrings };
export { detectDeviceLanguage, isRtlLanguage, SUPPORTED_LANGUAGES };

const LOCALES: Record<LanguageCode, AppStrings> = {
  ur,
  en,
  ar,
  hi,
  bn,
  tr,
  id,
  ms,
  fr,
  es,
};

export function getAppStrings(lang: LanguageCode): AppStrings {
  return LOCALES[lang] ?? en;
}
