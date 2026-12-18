package com.apnahisabplus.app

import android.content.Context
import com.getcapacitor.JSObject
import com.getcapacitor.PluginCall

/**
 * Google Play distribution delegate for ApnaAppUpdate.
 * Excludes all external APK downloading, unknown-source settings intents, and package-archive installers.
 */
internal object ApkUpdateDelegate {
    const val DISTRIBUTION_FLAVOR: String = "play"
    const val DIRECT_APK_UPDATES_ALLOWED: Boolean = false

    fun verifyAndInstallSignedUpdate(
        @Suppress("UNUSED_PARAMETER") context: Context,
        call: PluginCall
    ) {
        val result = JSObject()
        result.put("verified", false)
        result.put("installerLaunched", false)
        result.put(
            "reason",
            "Direct APK installation is disabled in Google Play builds. Please update through Google Play Store."
        )
        call.resolve(result)
    }
}
