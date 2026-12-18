package com.apnahisabplus.app

import android.content.Context
import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyPermanentlyInvalidatedException
import android.security.keystore.KeyProperties
import android.util.Base64
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.nio.charset.StandardCharsets
import java.security.KeyStore
import java.security.SecureRandom
import java.util.concurrent.atomic.AtomicBoolean
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

@CapacitorPlugin(name = "ApnaBiometric")
class BiometricAuthPlugin : Plugin() {

    companion object {
        private const val KEYSTORE_PROVIDER = "AndroidKeyStore"
        private const val KEY_ALIAS = "apna_hisab_biometric_aes_v1"
        private const val CIPHER_TRANSFORMATION = "AES/GCM/NoPadding"
        private const val GCM_TAG_LENGTH_BITS = 128
        private const val PREFS_NAME = "apna_biometric_keystore_prefs"
        private const val PREF_CIPHERTEXT = "wrapped_verifier_ct"
        private const val PREF_IV = "wrapped_verifier_iv"
        private const val VERIFIER_PREFIX = "APNA_BIO_V1:"
        private const val VERIFIER_RANDOM_BYTES = 32
    }

    private fun getStrongBiometricStatus(): Int {
        val act = activity ?: return BiometricManager.BIOMETRIC_ERROR_HW_UNAVAILABLE
        return BiometricManager.from(act)
            .canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG)
    }

    private fun statusReason(status: Int): String {
        return when (status) {
            BiometricManager.BIOMETRIC_SUCCESS -> "Biometric authentication available."
            BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED ->
                "No biometric credential enrolled on this device."
            BiometricManager.BIOMETRIC_ERROR_NO_HARDWARE ->
                "This device does not have biometric hardware."
            BiometricManager.BIOMETRIC_ERROR_HW_UNAVAILABLE ->
                "Biometric hardware is currently unavailable."
            BiometricManager.BIOMETRIC_ERROR_SECURITY_UPDATE_REQUIRED ->
                "A system security update is required for biometrics."
            else -> "Biometric authentication is unavailable on this device."
        }
    }

    private fun hasStoredCredential(): Boolean {
        val ctx = context ?: return false
        val prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val ct = prefs.getString(PREF_CIPHERTEXT, null)
        val iv = prefs.getString(PREF_IV, null)
        if (ct.isNullOrBlank() || iv.isNullOrBlank()) return false
        return try {
            val ks = KeyStore.getInstance(KEYSTORE_PROVIDER).apply { load(null) }
            ks.containsAlias(KEY_ALIAS)
        } catch (_: Exception) {
            false
        }
    }

    private fun deleteStoredCredential() {
        try {
            val ks = KeyStore.getInstance(KEYSTORE_PROVIDER).apply { load(null) }
            if (ks.containsAlias(KEY_ALIAS)) {
                ks.deleteEntry(KEY_ALIAS)
            }
        } catch (_: Exception) {
            // Ignore cleanup failure
        }
        try {
            context?.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                ?.edit()
                ?.clear()
                ?.commit()
        } catch (_: Exception) {
            // Ignore cleanup failure
        }
    }

    private fun createFreshBiometricSecretKey(): SecretKey {
        val keyGenerator = KeyGenerator.getInstance(
            KeyProperties.KEY_ALGORITHM_AES,
            KEYSTORE_PROVIDER
        )
        val builder = KeyGenParameterSpec.Builder(
            KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .setUserAuthenticationRequired(true)
            .setInvalidatedByBiometricEnrollment(true)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            builder.setUserAuthenticationParameters(
                0,
                KeyProperties.AUTH_BIOMETRIC_STRONG
            )
        } else {
            @Suppress("DEPRECATION")
            builder.setUserAuthenticationValidityDurationSeconds(-1)
        }

        keyGenerator.init(builder.build())
        return keyGenerator.generateKey()
    }

    private fun loadExistingSecretKey(): SecretKey? {
        val ks = KeyStore.getInstance(KEYSTORE_PROVIDER).apply { load(null) }
        return ks.getKey(KEY_ALIAS, null) as? SecretKey
    }

    @PluginMethod
    fun isAvailable(call: PluginCall) {
        val status = getStrongBiometricStatus()
        val available = status == BiometricManager.BIOMETRIC_SUCCESS
        call.resolve(
            JSObject().apply {
                put("available", available)
                put("strongBiometric", available)
                put("hasEnrolledCredential", hasStoredCredential())
                put("reason", statusReason(status))
            }
        )
    }

    @PluginMethod
    fun clearCredential(call: PluginCall) {
        deleteStoredCredential()
        call.resolve(JSObject().apply { put("cleared", true) })
    }

    @PluginMethod
    fun enroll(call: PluginCall) {
        val act = activity
        if (act == null || act.isFinishing) {
            call.resolve(
                JSObject().apply {
                    put("enrolled", false)
                    put("reason", "Activity unavailable for biometric enrollment.")
                }
            )
            return
        }

        val status = getStrongBiometricStatus()
        if (status != BiometricManager.BIOMETRIC_SUCCESS) {
            call.resolve(
                JSObject().apply {
                    put("enrolled", false)
                    put("reason", statusReason(status))
                }
            )
            return
        }

        val title = call.getString("title")?.takeIf { it.isNotBlank() } ?: "Enable Biometric Lock"
        val subtitle = call.getString("subtitle")?.takeIf { it.isNotBlank() }
            ?: "Verify your fingerprint or biometric to bind hardware protection"
        val negativeText = call.getString("negativeButtonText")?.takeIf { it.isNotBlank() } ?: "Cancel"

        val cipher: Cipher = try {
            deleteStoredCredential()
            val secretKey = createFreshBiometricSecretKey()
            Cipher.getInstance(CIPHER_TRANSFORMATION).apply {
                init(Cipher.ENCRYPT_MODE, secretKey)
            }
        } catch (ex: Exception) {
            deleteStoredCredential()
            call.resolve(
                JSObject().apply {
                    put("enrolled", false)
                    put("reason", ex.localizedMessage ?: "Unable to initialize AndroidKeyStore key.")
                }
            )
            return
        }

        val settled = AtomicBoolean(false)
        act.runOnUiThread {
            try {
                val executor = ContextCompat.getMainExecutor(act)
                val prompt = BiometricPrompt(
                    act,
                    executor,
                    object : BiometricPrompt.AuthenticationCallback() {
                        override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                            super.onAuthenticationSucceeded(result)
                            if (!settled.compareAndSet(false, true)) return
                            val authedCipher = result.cryptoObject?.cipher
                            if (authedCipher == null) {
                                deleteStoredCredential()
                                call.resolve(
                                    JSObject().apply {
                                        put("enrolled", false)
                                        put("reason", "Biometric CryptoObject cipher was not returned.")
                                    }
                                )
                                return
                            }

                            try {
                                val prefixBytes = VERIFIER_PREFIX.toByteArray(StandardCharsets.UTF_8)
                                val nonce = ByteArray(VERIFIER_RANDOM_BYTES)
                                SecureRandom().nextBytes(nonce)
                                val payload = ByteArray(prefixBytes.size + nonce.size)
                                System.arraycopy(prefixBytes, 0, payload, 0, prefixBytes.size)
                                System.arraycopy(nonce, 0, payload, prefixBytes.size, nonce.size)

                                val ciphertext = authedCipher.doFinal(payload)
                                val iv = authedCipher.iv
                                payload.fill(0)
                                nonce.fill(0)

                                val ctx = context
                                if (ctx == null || iv == null || iv.isEmpty()) {
                                    deleteStoredCredential()
                                    call.resolve(
                                        JSObject().apply {
                                            put("enrolled", false)
                                            put("reason", "Unable to persist wrapped biometric verifier.")
                                        }
                                    )
                                    return
                                }

                                ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                                    .edit()
                                    .putString(
                                        PREF_CIPHERTEXT,
                                        Base64.encodeToString(ciphertext, Base64.NO_WRAP)
                                    )
                                    .putString(
                                        PREF_IV,
                                        Base64.encodeToString(iv, Base64.NO_WRAP)
                                    )
                                    .commit()

                                call.resolve(
                                    JSObject().apply {
                                        put("enrolled", true)
                                        put("keyAlias", KEY_ALIAS)
                                        put("hardwareBacked", true)
                                    }
                                )
                            } catch (ex: Exception) {
                                deleteStoredCredential()
                                call.resolve(
                                    JSObject().apply {
                                        put("enrolled", false)
                                        put(
                                            "reason",
                                            ex.localizedMessage ?: "Failed to bind biometric credential."
                                        )
                                    }
                                )
                            }
                        }

                        override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                            super.onAuthenticationError(errorCode, errString)
                            if (!settled.compareAndSet(false, true)) return
                            deleteStoredCredential()
                            call.resolve(
                                JSObject().apply {
                                    put("enrolled", false)
                                    put("cancelled", errorCode == BiometricPrompt.ERROR_NEGATIVE_BUTTON || errorCode == BiometricPrompt.ERROR_USER_CANCELED)
                                    put("errorCode", errorCode)
                                    put("reason", errString.toString())
                                }
                            )
                        }
                    }
                )

                val info = BiometricPrompt.PromptInfo.Builder()
                    .setTitle(title)
                    .setSubtitle(subtitle)
                    .setNegativeButtonText(negativeText)
                    .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG)
                    .build()

                prompt.authenticate(info, BiometricPrompt.CryptoObject(cipher))
            } catch (ex: Exception) {
                if (settled.compareAndSet(false, true)) {
                    deleteStoredCredential()
                    call.resolve(
                        JSObject().apply {
                            put("enrolled", false)
                            put("reason", ex.localizedMessage ?: "BiometricPrompt failed to start.")
                        }
                    )
                }
            }
        }
    }

    @PluginMethod
    fun authenticate(call: PluginCall) {
        val act = activity
        if (act == null || act.isFinishing) {
            call.resolve(
                JSObject().apply {
                    put("verified", false)
                    put("reason", "Activity unavailable for biometric verification.")
                }
            )
            return
        }

        val status = getStrongBiometricStatus()
        if (status != BiometricManager.BIOMETRIC_SUCCESS) {
            call.resolve(
                JSObject().apply {
                    put("verified", false)
                    put("reason", statusReason(status))
                }
            )
            return
        }

        val ctx = context
        val prefs = ctx?.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val ctB64 = prefs?.getString(PREF_CIPHERTEXT, null)
        val ivB64 = prefs?.getString(PREF_IV, null)
        if (ctB64.isNullOrBlank() || ivB64.isNullOrBlank()) {
            call.resolve(
                JSObject().apply {
                    put("verified", false)
                    put("needsReenroll", true)
                    put("reason", "Biometric credential not enrolled on this device. Unlock with your 4-digit PIN.")
                }
            )
            return
        }

        val ciphertextBytes: ByteArray
        val ivBytes: ByteArray
        try {
            ciphertextBytes = Base64.decode(ctB64, Base64.DEFAULT)
            ivBytes = Base64.decode(ivB64, Base64.DEFAULT)
        } catch (_: Exception) {
            deleteStoredCredential()
            call.resolve(
                JSObject().apply {
                    put("verified", false)
                    put("needsReenroll", true)
                    put("reason", "Stored biometric verifier is invalid. Unlock with your 4-digit PIN.")
                }
            )
            return
        }

        val decryptCipher: Cipher = try {
            val secretKey = loadExistingSecretKey()
            if (secretKey == null) {
                deleteStoredCredential()
                call.resolve(
                    JSObject().apply {
                        put("verified", false)
                        put("needsReenroll", true)
                        put("reason", "AndroidKeyStore key missing. Unlock with your 4-digit PIN.")
                    }
                )
                return
            }
            Cipher.getInstance(CIPHER_TRANSFORMATION).apply {
                init(
                    Cipher.DECRYPT_MODE,
                    secretKey,
                    GCMParameterSpec(GCM_TAG_LENGTH_BITS, ivBytes)
                )
            }
        } catch (_: KeyPermanentlyInvalidatedException) {
            deleteStoredCredential()
            call.resolve(
                JSObject().apply {
                    put("verified", false)
                    put("invalidated", true)
                    put("needsReenroll", true)
                    put("reason", "Device biometrics changed. Unlock with your 4-digit PIN and re-enable biometric lock.")
                }
            )
            return
        } catch (ex: Exception) {
            call.resolve(
                JSObject().apply {
                    put("verified", false)
                    put("reason", ex.localizedMessage ?: "Unable to prepare biometric verification.")
                }
            )
            return
        }

        val title = call.getString("title")?.takeIf { it.isNotBlank() } ?: "Unlock Apna Hisab Plus"
        val subtitle = call.getString("subtitle")?.takeIf { it.isNotBlank() }
            ?: "Verify your fingerprint or biometric"
        val negativeText = call.getString("negativeButtonText")?.takeIf { it.isNotBlank() } ?: "Use PIN"

        val settled = AtomicBoolean(false)
        act.runOnUiThread {
            try {
                val executor = ContextCompat.getMainExecutor(act)
                val prompt = BiometricPrompt(
                    act,
                    executor,
                    object : BiometricPrompt.AuthenticationCallback() {
                        override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                            super.onAuthenticationSucceeded(result)
                            if (!settled.compareAndSet(false, true)) return
                            val authedCipher = result.cryptoObject?.cipher
                            if (authedCipher == null) {
                                call.resolve(
                                    JSObject().apply {
                                        put("verified", false)
                                        put("reason", "Missing verified CryptoObject cipher.")
                                    }
                                )
                                return
                            }

                            try {
                                val plaintext = authedCipher.doFinal(ciphertextBytes)
                                val prefixBytes = VERIFIER_PREFIX.toByteArray(StandardCharsets.UTF_8)
                                val expectedLength = prefixBytes.size + VERIFIER_RANDOM_BYTES
                                val prefixMatches = plaintext.size == expectedLength &&
                                    plaintext.sliceArray(0 until prefixBytes.size).contentEquals(prefixBytes)
                                plaintext.fill(0)

                                if (!prefixMatches) {
                                    call.resolve(
                                        JSObject().apply {
                                            put("verified", false)
                                            put("reason", "Biometric verifier mismatch.")
                                        }
                                    )
                                    return
                                }

                                call.resolve(JSObject().apply { put("verified", true) })
                            } catch (_: Exception) {
                                call.resolve(
                                    JSObject().apply {
                                        put("verified", false)
                                        put("reason", "Biometric cryptographic verification failed.")
                                    }
                                )
                            }
                        }

                        override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                            super.onAuthenticationError(errorCode, errString)
                            if (!settled.compareAndSet(false, true)) return
                            call.resolve(
                                JSObject().apply {
                                    put("verified", false)
                                    put("errorCode", errorCode)
                                    put("reason", errString.toString())
                                }
                            )
                        }
                    }
                )

                val info = BiometricPrompt.PromptInfo.Builder()
                    .setTitle(title)
                    .setSubtitle(subtitle)
                    .setNegativeButtonText(negativeText)
                    .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG)
                    .build()

                prompt.authenticate(info, BiometricPrompt.CryptoObject(decryptCipher))
            } catch (ex: Exception) {
                if (settled.compareAndSet(false, true)) {
                    call.resolve(
                        JSObject().apply {
                            put("verified", false)
                            put("reason", ex.localizedMessage ?: "Biometric prompt failed.")
                        }
                    )
                }
            }
        }
    }
}
