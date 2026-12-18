package com.apnahisabplus.app

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Base64
import androidx.core.content.FileProvider
import com.getcapacitor.JSObject
import com.getcapacitor.PluginCall
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.InetAddress
import java.net.URL
import java.security.KeyFactory
import java.security.MessageDigest
import java.security.Signature
import java.security.spec.X509EncodedKeySpec
import java.util.concurrent.Executors

/**
 * Direct distribution delegate preserving the complete fail-closed Signed APK Update Verifier & Installer:
 * 1. Verifies ECDSA P-256 (SHA256withECDSA) manifest signature with public key only.
 * 2. Enforces package ID (com.apnahisabplus.app), HTTPS download URL, and strictly increasing versionCode.
 * 3. Streams APK to app-private cacheDir/apna_updates/ only and cleans partial files on error.
 * 4. Verifies exact SHA-256 file digest AND archive signing certificate match against installed app.
 */
internal object ApkUpdateDelegate {
    const val DISTRIBUTION_FLAVOR: String = "direct"
    const val DIRECT_APK_UPDATES_ALLOWED: Boolean = true

    private const val EXPECTED_PACKAGE = "com.apnahisabplus.app"
    private const val MAX_APK_BYTES = 150L * 1024L * 1024L
    private const val UPDATES_SUBDIR = "apna_updates"

    private val executor = Executors.newSingleThreadExecutor()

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
    private fun getInstalledPkgInfo(context: Context): PackageInfo {
        val pm = context.packageManager
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            pm.getPackageInfo(context.packageName, PackageManager.GET_SIGNING_CERTIFICATES)
        } else {
            pm.getPackageInfo(context.packageName, PackageManager.GET_SIGNATURES)
        }
    }

    @Suppress("DEPRECATION")
    private fun getArchivePkgInfo(context: Context, apkPath: String): PackageInfo? {
        val pm = context.packageManager
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            pm.getPackageArchiveInfo(apkPath, PackageManager.GET_SIGNING_CERTIFICATES)
        } else {
            pm.getPackageArchiveInfo(apkPath, PackageManager.GET_SIGNATURES)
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

    private fun p1363ToDer(p1363: ByteArray): ByteArray? {
        if (p1363.size != 64) return null
        fun encodeInt(src: ByteArray): ByteArray {
            var idx = 0
            while (idx < src.size - 1 && src[idx] == 0.toByte()) idx++
            val slice = src.copyOfRange(idx, src.size)
            val needsPad = (slice[0].toInt() and 0x80) != 0
            val out = ByteArray(2 + (if (needsPad) 1 else 0) + slice.size)
            out[0] = 0x02
            out[1] = ((if (needsPad) 1 else 0) + slice.size).toByte()
            var dest = 2
            if (needsPad) {
                out[dest++] = 0x00
            }
            System.arraycopy(slice, 0, out, dest, slice.size)
            return out
        }
        val rDer = encodeInt(p1363.copyOfRange(0, 32))
        val sDer = encodeInt(p1363.copyOfRange(32, 64))
        val totalLen = rDer.size + sDer.size
        val res = ByteArray(2 + totalLen)
        res[0] = 0x30
        res[1] = totalLen.toByte()
        System.arraycopy(rDer, 0, res, 2, rDer.size)
        System.arraycopy(sDer, 0, res, 2 + rDer.size, sDer.size)
        return res
    }

    private fun verifyEcdsaSignature(
        canonicalPayload: String,
        signatureB64Url: String,
        publicKeySpkiB64Url: String
    ): Boolean {
        if (signatureB64Url.isBlank() || publicKeySpkiB64Url.isBlank()) return false
        val rawSig = Base64.decode(signatureB64Url, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
        val derSig = p1363ToDer(rawSig) ?: return false
        val spkiBytes = Base64.decode(publicKeySpkiB64Url, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
        val pubKey = KeyFactory.getInstance("EC").generatePublic(X509EncodedKeySpec(spkiBytes))
        val verifier = Signature.getInstance("SHA256withECDSA")
        verifier.initVerify(pubKey)
        verifier.update(canonicalPayload.toByteArray(Charsets.UTF_8))
        return verifier.verify(derSig)
    }

    private fun isSafeHttpsHost(url: URL): Boolean {
        if (!url.protocol.equals("https", ignoreCase = true)) return false
        if (!url.userInfo.isNullOrBlank()) return false
        val host = url.host ?: return false
        val addrs = InetAddress.getAllByName(host)
        if (addrs.isEmpty()) return false
        for (addr in addrs) {
            if (addr.isAnyLocalAddress || addr.isLoopbackAddress || addr.isLinkLocalAddress || addr.isSiteLocalAddress || addr.isMulticastAddress) {
                return false
            }
            val raw = addr.address
            if (raw.size == 4) {
                val b0 = raw[0].toInt() and 0xff
                val b1 = raw[1].toInt() and 0xff
                if (b0 == 100 && b1 in 64..127) return false // CGNAT 100.64.0.0/10
                if (b0 == 0) return false
            } else if (raw.size == 16) {
                // IPv6 Unique Local (fc00::/7)
                if ((raw[0].toInt() and 0xfe) == 0xfc) return false
            }
        }
        return true
    }

    private fun openVerifiedConnection(initialUrlStr: String): HttpURLConnection {
        var currentUrl = URL(initialUrlStr)
        var hops = 0
        while (true) {
            if (!isSafeHttpsHost(currentUrl)) {
                throw SecurityException("Unsafe or non-HTTPS download URL blocked.")
            }
            val conn = (currentUrl.openConnection() as HttpURLConnection).apply {
                connectTimeout = 15_000
                readTimeout = 30_000
                instanceFollowRedirects = false
            }
            conn.connect()
            val code = conn.responseCode
            if (code in 300..399) {
                val location = conn.getHeaderField("Location")
                conn.disconnect()
                if (location.isNullOrBlank() || hops >= 3) {
                    throw SecurityException("Update server redirect limit exceeded or invalid redirect location.")
                }
                currentUrl = URL(currentUrl, location)
                hops += 1
                continue
            }
            if (code !in 200..299) {
                conn.disconnect()
                throw SecurityException("Update server returned HTTP $code.")
            }
            return conn
        }
    }

    fun verifyAndInstallSignedUpdate(context: Context, call: PluginCall) {
        val packageName = call.getString("packageName") ?: ""
        val versionCodeLong = call.getData().optLong("versionCode", -1L)
        val downloadUrlStr = call.getString("downloadUrl") ?: ""
        val expectedApkSha256 = (call.getString("apkSha256") ?: "").trim().lowercase()
        val expectedSigningCertSha256 = (call.getString("signingCertSha256") ?: "").trim().lowercase()
        val manifestSignature = call.getString("manifestSignature") ?: ""
        val publicKeySpkiBase64 = call.getString("publicKeySpkiBase64") ?: ""
        val canonicalPayload = call.getString("canonicalPayload") ?: ""

        if (packageName != EXPECTED_PACKAGE || context.packageName != EXPECTED_PACKAGE) {
            call.reject("Package ID mismatch.")
            return
        }

        executor.execute {
            var tempApkFile: File? = null
            var conn: HttpURLConnection? = null
            try {
                val installedInfo = getInstalledPkgInfo(context)
                val installedVersion = longVersionCodeCompat(installedInfo)
                val installedCertSha256 = extractPrimarySigningCertSha256(installedInfo)
                    ?: throw SecurityException("Installed app signing certificate could not be inspected.")

                if (versionCodeLong <= installedVersion) {
                    throw SecurityException("Version downgrade or replay blocked.")
                }
                if (expectedSigningCertSha256 != installedCertSha256) {
                    throw SecurityException("Manifest signing certificate does not match installed app certificate.")
                }
                if (!Regex("^[0-9a-f]{64}$").matches(expectedApkSha256)) {
                    throw SecurityException("Invalid expected APK SHA-256 digest.")
                }
                if (!verifyEcdsaSignature(canonicalPayload, manifestSignature, publicKeySpkiBase64)) {
                    throw SecurityException("ECDSA P-256 manifest signature verification failed.")
                }

                val updatesDir = File(context.cacheDir, UPDATES_SUBDIR).apply { mkdirs() }
                updatesDir.listFiles()?.forEach { stale ->
                    if (stale.isFile && stale.name.endsWith(".apk")) {
                        stale.delete()
                    }
                }
                tempApkFile = File(updatesDir, "apna-hisab-update-$versionCodeLong.apk")

                conn = openVerifiedConnection(downloadUrlStr)
                if (conn.contentLengthLong > MAX_APK_BYTES) {
                    throw SecurityException("APK size exceeds safe maximum limit.")
                }

                val digest = MessageDigest.getInstance("SHA-256")
                var totalRead = 0L
                conn.inputStream.use { input ->
                    FileOutputStream(tempApkFile).use { output ->
                        val buffer = ByteArray(8192)
                        while (true) {
                            val read = input.read(buffer)
                            if (read <= 0) break
                            totalRead += read
                            if (totalRead > MAX_APK_BYTES) {
                                throw SecurityException("Downloaded APK exceeds maximum size limit.")
                            }
                            digest.update(buffer, 0, read)
                            output.write(buffer, 0, read)
                        }
                    }
                }

                val actualSha256 = bytesToHex(digest.digest())
                if (actualSha256 != expectedApkSha256) {
                    throw SecurityException("Downloaded APK SHA-256 integrity mismatch.")
                }

                val archiveInfo = getArchivePkgInfo(context, tempApkFile.absolutePath)
                    ?: throw SecurityException("Downloaded file is not a valid Android APK package.")
                if (archiveInfo.packageName != EXPECTED_PACKAGE) {
                    throw SecurityException("Archive package ID mismatch.")
                }
                if (longVersionCodeCompat(archiveInfo) != versionCodeLong) {
                    throw SecurityException("Archive versionCode does not match signed manifest.")
                }
                val archiveCertSha256 = extractPrimarySigningCertSha256(archiveInfo)
                if (archiveCertSha256 != installedCertSha256) {
                    throw SecurityException("Archive signing certificate does not match installed app key.")
                }

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
                    !context.packageManager.canRequestPackageInstalls()
                ) {
                    try {
                        val permIntent = Intent(
                            Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                            Uri.parse("package:${context.packageName}")
                        ).apply {
                            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        }
                        context.startActivity(permIntent)
                    } catch (_: ActivityNotFoundException) {
                        // Device settings screen unavailable; report clear message below
                    }
                    val permResult = JSObject()
                    permResult.put("verified", true)
                    permResult.put("installerLaunched", false)
                    permResult.put(
                        "reason",
                        "Verified APK ready, but install permission for unknown sources is disabled. Enable it in Settings and retry."
                    )
                    call.resolve(permResult)
                    return@execute
                }

                val apkUri = FileProvider.getUriForFile(
                    context,
                    "${context.packageName}.fileprovider",
                    tempApkFile
                )
                val installIntent = Intent(Intent.ACTION_VIEW).apply {
                    setDataAndType(apkUri, "application/vnd.android.package-archive")
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }
                try {
                    context.startActivity(installIntent)
                } catch (_: ActivityNotFoundException) {
                    throw SecurityException("No package installer activity available on this device.")
                }

                val result = JSObject()
                result.put("verified", true)
                result.put("installerLaunched", true)
                call.resolve(result)
            } catch (ex: Exception) {
                try {
                    tempApkFile?.delete()
                } catch (_: Throwable) {
                    // Best-effort cleanup
                }
                val result = JSObject()
                result.put("verified", false)
                result.put("installerLaunched", false)
                result.put("reason", ex.message ?: "Update verification failed.")
                call.resolve(result)
            } finally {
                try {
                    conn?.disconnect()
                } catch (_: Throwable) {
                    // Ignore disconnect errors
                }
            }
        }
    }
}
