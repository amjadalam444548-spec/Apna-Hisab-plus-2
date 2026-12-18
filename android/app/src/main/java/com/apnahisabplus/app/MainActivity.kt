package com.apnahisabplus.app

import android.os.Bundle
import android.webkit.WebSettings
import android.webkit.WebView
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(BiometricAuthPlugin::class.java)
        registerPlugin(VaultKeyPlugin::class.java)
        registerPlugin(AppUpdatePlugin::class.java)
        registerPlugin(NotificationPermissionPlugin::class.java)
        if (AdsConfig.ADS_ENABLED) {
            AdsConfig.initializeIfEnabled(applicationContext)
        }
        super.onCreate(savedInstanceState)

        // Harden WebView security settings without interfering with Capacitor https://localhost asset loading
        bridge?.webView?.let { webView ->
            WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
            webView.settings.apply {
                mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                allowFileAccess = false
                allowContentAccess = false
                allowFileAccessFromFileURLs = false
                allowUniversalAccessFromFileURLs = false
                saveFormData = false
                setGeolocationEnabled(false)
            }
        }
    }
}
