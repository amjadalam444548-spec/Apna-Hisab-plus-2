package com.apnahisabplus.app

import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.os.Build
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.security.MessageDigest

/**
 * Single Capacitor Plugin facade (ApnaAppUpdate) registered once across all flavors.
 * Delegates distribution-specific APK update behavior to flavor-specific ApkUpdateDelegate:
 * - play flavor: fails closed with zero APK downloader/installer code in the bundle.
 * - direct flavor: runs full fail-closed ECDSA P-256 + SHA-256 + FileProvider installer flow.
 */
@CapacitorPlugin(name = "ApnaAppUpdate")
class AppUpdatePlugin : Plugin() {

    private fun bytesToHex(bytes: ByteArray): String {
        val sb = StringBuilder(bytes.size * 2)
        for (b in bytes) {
            sb.append(String.format("%02x", b))
        }
        return sb.toString()
    }

    private fun sha256Hex(bytes: ByteArray): String {
        return bytesToHex(MessageDigest.getInstance("SHA-256").digest(bytes))
    }

    @Suppress("DEPRECATION")
    private fun extractPrimarySigningCertSha256(pkgInfo: PackageInfo?): String? {
        if (pkgInfo == null) return null
        val signatures = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            val signingInfo = pkgInfo.signingInfo ?: return null
            if (signingInfo.hasMultipleSigners()) signingInfo.apkContentsSigners else signingInfo.signingCertificateHistory
        } else {
            pkgInfo.signatures
        }
        val firstSig = signatures?.firstOrNull() ?: return null
        return sha256Hex(firstSig.toByteArray())
    }

    @Suppress("DEPRECATION")
    private fun getInstalledPkgInfo(): PackageInfo {
        val pm = context.packageManager
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            pm.getPackageInfo(context.packageName, PackageManager.GET_SIGNING_CERTIFICATES)
        } else {
            pm.getPackageInfo(context.packageName, PackageManager.GET_SIGNATURES)
        }
    }

    private fun longVersionCodeCompat(pkgInfo: PackageInfo): Long {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            pkgInfo.longVersionCode
        } else {
            @Suppress("DEPRECATION")
            pkgInfo.versionCode.toLong()
        }
    }

    @PluginMethod
    fun getInstalledPackageInfo(call: PluginCall) {
        try {
            val info = getInstalledPkgInfo()
            val certSha256 = extractPrimarySigningCertSha256(info) ?: ""
            val result = JSObject()
            result.put("packageName", context.packageName)
            result.put("versionCode", longVersionCodeCompat(info))
            result.put("versionName", info.versionName ?: "")
            result.put("signingCertSha256", certSha256)
            result.put("distributionFlavor", ApkUpdateDelegate.DISTRIBUTION_FLAVOR)
            result.put("directApkUpdatesAllowed", ApkUpdateDelegate.DIRECT_APK_UPDATES_ALLOWED)
            call.resolve(result)
        } catch (ex: Exception) {
            call.reject("Unable to read installed package info.", ex)
        }
    }

    @PluginMethod
    fun verifyAndInstallSignedUpdate(call: PluginCall) {
        ApkUpdateDelegate.verifyAndInstallSignedUpdate(context, call)
    }
}
