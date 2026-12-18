package com.apnahisabplus.app

import android.app.Activity
import android.content.Context

/**
 * Future Google AdMob Full-Screen Interstitial Ads configuration & policy guard.
 *
 * Strictly disabled while ADS_ENABLED == false:
 * - Zero ad requests are sent.
 * - Zero ad SDK initialization executes.
 * - Zero ads are displayed.
 *
 * Policy & UX rules when enabled in a future release:
 * - Full-screen interstitial format only (ADS_TYPE = "INTERSTITIAL").
 * - Target display experience ~5 seconds where supported by AdMob, always
 *   honoring AdMob's own close-button timing (never force-dismissed).
 * - Allowed only at natural transition points, never on launch, exit,
 *   or while users are entering/editing financial records.
 */
object AdsConfig {
    const val ADS_ENABLED: Boolean = BuildConfig.ADS_ENABLED
    const val ADS_TYPE: String = BuildConfig.ADS_TYPE
    const val ADS_DURATION_TARGET_SECONDS: Int = BuildConfig.ADS_DURATION_TARGET_SECONDS
    const val ADS_APP_ID: String = BuildConfig.ADS_APP_ID

    // Google Play / AdMob compliance safeguards
    const val MIN_INTERSTITIAL_COOLDOWN_MS: Long = 120_000L
    const val RESPECT_ADMOB_CLOSE_CONTROLS: Boolean = true
    const val ALLOW_ON_APP_LAUNCH: Boolean = false
    const val ALLOW_ON_APP_EXIT: Boolean = false
    const val ALLOW_DURING_FINANCIAL_ENTRY: Boolean = false

    @Volatile
    private var lastShownTimestampMs: Long = 0L

    enum class NaturalTransitionPoint {
        INSIGHTS_OPENED,
        SAVINGS_MAP_COMPLETED,
        SETTINGS_CLOSED
    }

    fun initializeIfEnabled(@Suppress("UNUSED_PARAMETER") context: Context) {
        if (!ADS_ENABLED) {
            return
        }
        // Future initialization hook: MobileAds.initialize(context) {}
    }

    fun preloadInterstitialIfEnabled(@Suppress("UNUSED_PARAMETER") context: Context) {
        if (!ADS_ENABLED) {
            return
        }
        // Future InterstitialAd.load(...) hook when ADS_ENABLED == true
    }

    fun canShowInterstitial(
        transitionPoint: NaturalTransitionPoint,
        isEnteringOrEditingFinancialRecord: Boolean,
        nowMs: Long = System.currentTimeMillis()
    ): Boolean {
        if (!ADS_ENABLED) return false
        if (ADS_TYPE != "INTERSTITIAL") return false
        if (isEnteringOrEditingFinancialRecord && !ALLOW_DURING_FINANCIAL_ENTRY) return false
        if (lastShownTimestampMs > 0L && nowMs - lastShownTimestampMs < MIN_INTERSTITIAL_COOLDOWN_MS) {
            return false
        }
        return when (transitionPoint) {
            NaturalTransitionPoint.INSIGHTS_OPENED,
            NaturalTransitionPoint.SAVINGS_MAP_COMPLETED,
            NaturalTransitionPoint.SETTINGS_CLOSED -> true
        }
    }

    fun showInterstitialAtTransitionIfEligible(
        @Suppress("UNUSED_PARAMETER") activity: Activity?,
        transitionPoint: NaturalTransitionPoint,
        isEnteringOrEditingFinancialRecord: Boolean
    ): Boolean {
        if (!ADS_ENABLED) {
            return false
        }
        val nowMs = System.currentTimeMillis()
        if (!canShowInterstitial(transitionPoint, isEnteringOrEditingFinancialRecord, nowMs)) {
            return false
        }
        // Future full-screen AdMob interstitial presentation hook:
        // Must always respect Google AdMob's native close button and never force-dismiss.
        return false
    }
}
