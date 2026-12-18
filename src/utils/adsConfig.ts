/**
 * Dedicated Google AdMob Full-Screen Interstitial Ads configuration placeholder.
 *
 * Ads remain strictly disabled (`ADS_ENABLED = false`) across web and Android
 * until explicitly enabled in a future release. While `ADS_ENABLED` is `false`,
 * no ads load, no ads display, and no advertising SDK initialization runs.
 */
export const ADS_ENABLED: boolean = false;

export const ADS_TYPE = 'INTERSTITIAL' as const;

export const ADS_DURATION_TARGET_SECONDS = 5;

export const ADS_APP_ID = 'ca-app-pub-3940256099942544~3347511713';

export const ADS_POLICY = {
  format: 'FULL_SCREEN_INTERSTITIAL',
  approximateDurationSeconds: ADS_DURATION_TARGET_SECONDS,
  strictlyEnforceExactDuration: false, // Never force-dismiss or bypass Google AdMob close controls
  respectNetworkCloseControls: true,
  allowOnAppLaunch: false,
  allowOnAppExit: false,
  allowDuringFinancialEntryOrEdit: false,
  minCooldownMs: 120_000,
} as const;

export type NaturalAdTransitionPoint =
  | 'insights_opened'
  | 'savings_map_completed'
  | 'settings_closed';

export interface AdsIntegrationStatus {
  enabled: boolean;
  type: typeof ADS_TYPE;
  durationTargetSeconds: number;
  appId: string;
  initialized: boolean;
}

export interface InterstitialEligibilityContext {
  isEnteringOrEditingFinancialRecord: boolean;
  isAppLaunch?: boolean;
  isAppExit?: boolean;
  nowMs?: number;
}

export interface InterstitialAttemptResult {
  shown: boolean;
  reason:
    | 'ads_disabled'
    | 'blocked_launch_or_exit'
    | 'blocked_financial_activity'
    | 'cooldown_active'
    | 'native_bridge_pending';
}

let lastInterstitialTimestampMs = 0;

export function isAdsEnabled(): boolean {
  return ADS_ENABLED === true;
}

export function initializeAdsPlaceholder(): AdsIntegrationStatus {
  if (!isAdsEnabled()) {
    return {
      enabled: false,
      type: ADS_TYPE,
      durationTargetSeconds: ADS_DURATION_TARGET_SECONDS,
      appId: ADS_APP_ID,
      initialized: false,
    };
  }

  return {
    enabled: true,
    type: ADS_TYPE,
    durationTargetSeconds: ADS_DURATION_TARGET_SECONDS,
    appId: ADS_APP_ID,
    initialized: true,
  };
}

export function canShowInterstitialAd(
  _transition: NaturalAdTransitionPoint,
  context: InterstitialEligibilityContext
): { eligible: boolean; reason: InterstitialAttemptResult['reason'] } {
  if (!isAdsEnabled()) {
    return { eligible: false, reason: 'ads_disabled' };
  }
  if (context.isAppLaunch || context.isAppExit) {
    return { eligible: false, reason: 'blocked_launch_or_exit' };
  }
  if (context.isEnteringOrEditingFinancialRecord) {
    return { eligible: false, reason: 'blocked_financial_activity' };
  }
  const nowMs = context.nowMs ?? Date.now();
  if (
    lastInterstitialTimestampMs > 0 &&
    nowMs - lastInterstitialTimestampMs < ADS_POLICY.minCooldownMs
  ) {
    return { eligible: false, reason: 'cooldown_active' };
  }
  return { eligible: true, reason: 'native_bridge_pending' };
}

export async function requestInterstitialAdAtTransition(
  transition: NaturalAdTransitionPoint,
  context: InterstitialEligibilityContext
): Promise<InterstitialAttemptResult> {
  if (!isAdsEnabled()) {
    return { shown: false, reason: 'ads_disabled' };
  }

  const check = canShowInterstitialAd(transition, context);
  if (!check.eligible) {
    return { shown: false, reason: check.reason };
  }

  // Future Google AdMob Interstitial hook:
  // AdMob controls the close button timing around ~5s target; never force-dismiss.
  lastInterstitialTimestampMs = context.nowMs ?? Date.now();
  return { shown: false, reason: 'native_bridge_pending' };
}
