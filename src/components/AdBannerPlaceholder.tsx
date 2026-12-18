import React from 'react';
import {
  ADS_DURATION_TARGET_SECONDS,
  ADS_ENABLED,
  ADS_TYPE,
  type NaturalAdTransitionPoint,
} from '../utils/adsConfig';

interface FullScreenInterstitialPlaceholderProps {
  transition?: NaturalAdTransitionPoint;
}

/**
 * Future Google AdMob Full-Screen Interstitial Ads placeholder.
 * Replaces any bottom-banner concept: covers full screen only when enabled
 * at natural transition points, and strictly renders nothing while `ADS_ENABLED === false`.
 */
export const FullScreenInterstitialPlaceholder: React.FC<
  FullScreenInterstitialPlaceholderProps
> = ({ transition }) => {
  if (!ADS_ENABLED) {
    return null;
  }

  return (
    <div
      data-ad-type={ADS_TYPE}
      data-ad-duration-target={ADS_DURATION_TARGET_SECONDS}
      data-ad-transition={transition ?? 'none'}
      className="fixed inset-0 z-50"
      aria-hidden="true"
    />
  );
};
