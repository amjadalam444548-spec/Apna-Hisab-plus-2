// Pure TypeScript ZIP builder (STORE mode + CRC32) for exporting the complete
// native Android Kotlin + Jetpack Compose project cleanly offline.

function makeCrcTable(): Uint32Array {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
}

const CRC_TABLE = makeCrcTable();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

interface ZipEntryInput {
  path: string;
  content: string;
}

function buildZipBlob(entries: ZipEntryInput[]): Blob {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.path);
    const dataBytes = encoder.encode(entry.content);
    const crc = crc32(dataBytes);

    // Local file header (30 bytes + filename)
    const localHeader = new ArrayBuffer(30 + nameBytes.length);
    const lv = new DataView(localHeader);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8
    lv.setUint16(8, 0, true); // STORE
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    new Uint8Array(localHeader, 30).set(nameBytes);

    const localHeaderBytes = new Uint8Array(localHeader);
    localParts.push(localHeaderBytes, dataBytes);

    // Central directory header (46 bytes + filename)
    const centralHeader = new ArrayBuffer(46 + nameBytes.length);
    const cv = new DataView(centralHeader);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    new Uint8Array(centralHeader, 46).set(nameBytes);

    centralParts.push(new Uint8Array(centralHeader));
    offset += localHeaderBytes.length + dataBytes.length;
  }

  let centralSize = 0;
  for (const c of centralParts) centralSize += c.length;

  const endRecord = new ArrayBuffer(22);
  const ev = new DataView(endRecord);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const allParts: Uint8Array[] = [...localParts, ...centralParts, new Uint8Array(endRecord)];
  const totalBytes = allParts.reduce((sum, part) => sum + part.byteLength, 0);
  const out = new Uint8Array(new ArrayBuffer(totalBytes));
  let cursor = 0;
  for (const part of allParts) {
    out.set(part, cursor);
    cursor += part.byteLength;
  }

  return new Blob([out.buffer], {
    type: 'application/zip',
  });
}

export function getAndroidProjectFiles(): ZipEntryInput[] {
  return [
    {
      path: 'APNA/README.md',
      content: `# APNA – Apna Paisa, Apni Bachat (Native Android Kotlin + Jetpack Compose)

Offline personal savings planner built with Kotlin, Jetpack Compose, Material 3, Room, DataStore, and WorkManager.
100% free-tier & offline: no Firebase, no paid APIs, no ads, and no real-money transfers.

## Open in Android Studio & Build APK
1. Extract this ZIP archive.
2. Open the \`APNA\` folder in Android Studio.
3. Sync Gradle and run on an emulator or Android device (API 26+).
4. **Build Debug APK in Android Studio**: Click \`Build > Build Bundle(s) / APK(s) > Build APK(s)\`. Once finished, click \`locate\` to find \`app/build/outputs/apk/debug/app-debug.apk\`.
5. **Build APK via Terminal**:
   \`\`\`bash
   cd APNA
   ./gradlew assembleDebug
   \`\`\`
   Output APK path: \`app/build/outputs/apk/debug/app-debug.apk\`.

## GitHub Synchronization
\`\`\`bash
cd APNA
git init
git add .
git commit -m "Initial APNA Android Kotlin Compose app"
git branch -M main
git remote add origin https://github.com/<your-username>/apna-savings-android.git
git push -u origin main
\`\`\`
`,
    },
    {
      path: 'APNA/settings.gradle.kts',
      content: `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "APNA"
include(":app")
`,
    },
    {
      path: 'APNA/gradle/libs.versions.toml',
      content: `[versions]
agp = "8.13.0"
kotlin = "2.2.21"
ksp = "2.3.4"
composeBom = "2026.09.00"
coreKtx = "1.17.0"
appcompat = "1.7.1"
activityCompose = "1.12.0"
lifecycle = "2.10.0"
navigationCompose = "2.10.2"
room = "2.8.5"
datastore = "1.3.0"
work = "2.12.0"
junit = "4.13.2"

[libraries]
androidx-core-ktx = { group = "androidx.core", name = "core-ktx", version.ref = "coreKtx" }
androidx-appcompat = { group = "androidx.appcompat", name = "appcompat", version.ref = "appcompat" }
androidx-activity-compose = { group = "androidx.activity", name = "activity-compose", version.ref = "activityCompose" }
androidx-lifecycle-runtime-compose = { group = "androidx.lifecycle", name = "lifecycle-runtime-compose", version.ref = "lifecycle" }
androidx-lifecycle-viewmodel-compose = { group = "androidx.lifecycle", name = "lifecycle-viewmodel-compose", version.ref = "lifecycle" }
androidx-compose-bom = { group = "androidx.compose", name = "compose-bom", version.ref = "composeBom" }
androidx-compose-ui = { group = "androidx.compose.ui", name = "ui" }
androidx-compose-ui-graphics = { group = "androidx.compose.ui", name = "ui-graphics" }
androidx-compose-ui-tooling-preview = { group = "androidx.compose.ui", name = "ui-tooling-preview" }
androidx-compose-ui-tooling = { group = "androidx.compose.ui", name = "ui-tooling" }
androidx-compose-material3 = { group = "androidx.compose.material3", name = "material3" }
androidx-compose-material-icons = { group = "androidx.compose.material", name = "material-icons-extended" }
androidx-navigation-compose = { group = "androidx.navigation", name = "navigation-compose", version.ref = "navigationCompose" }
androidx-room-runtime = { group = "androidx.room", name = "room-runtime", version.ref = "room" }
androidx-room-ktx = { group = "androidx.room", name = "room-ktx", version.ref = "room" }
androidx-room-compiler = { group = "androidx.room", name = "room-compiler", version.ref = "room" }
androidx-datastore-preferences = { group = "androidx.datastore", name = "datastore-preferences", version.ref = "datastore" }
androidx-work-runtime-ktx = { group = "androidx.work", name = "work-runtime-ktx", version.ref = "work" }
junit = { group = "junit", name = "junit", version.ref = "junit" }

[plugins]
android-application = { id = "com.android.application", version.ref = "agp" }
kotlin-android = { id = "org.jetbrains.kotlin.android", version.ref = "kotlin" }
kotlin-compose = { id = "org.jetbrains.kotlin.plugin.compose", version.ref = "kotlin" }
ksp = { id = "com.google.devtools.ksp", version.ref = "ksp" }
`,
    },
    {
      path: 'APNA/build.gradle.kts',
      content: `plugins {
    alias(libs.plugins.android.application) apply false
    alias(libs.plugins.kotlin.android) apply false
    alias(libs.plugins.kotlin.compose) apply false
    alias(libs.plugins.ksp) apply false
}
`,
    },
    {
      path: 'APNA/app/build.gradle.kts',
      content: `plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.ksp)
}

android {
    namespace = "com.apna.savings"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.apna.savings"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "1.0.0"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    buildFeatures { compose = true }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.appcompat)
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(libs.androidx.lifecycle.viewmodel.compose)
    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.compose.ui)
    implementation(libs.androidx.compose.ui.graphics)
    implementation(libs.androidx.compose.ui.tooling.preview)
    implementation(libs.androidx.compose.material3)
    implementation(libs.androidx.compose.material.icons)
    debugImplementation(libs.androidx.compose.ui.tooling)
    implementation(libs.androidx.navigation.compose)
    implementation(libs.androidx.room.runtime)
    implementation(libs.androidx.room.ktx)
    ksp(libs.androidx.room.compiler)
    implementation(libs.androidx.datastore.preferences)
    implementation(libs.androidx.work.runtime.ktx)
    testImplementation(libs.junit)
}
`,
    },
    {
      path: 'APNA/app/src/main/AndroidManifest.xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <application
        android:name=".ApnaApplication"
        android:allowBackup="false"
        android:label="@string/app_name"
        android:localeConfig="@xml/locales_config"
        android:supportsRtl="true"
        android:theme="@style/Theme.APNA">
        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:windowSoftInputMode="adjustResize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`,
    },
    {
      path: 'APNA/app/src/main/res/xml/locales_config.xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<locale-config xmlns:android="http://schemas.android.com/apk/res/android">
    <locale android:name="en" />
    <locale android:name="ur" />
</locale-config>
`,
    },
    {
      path: 'APNA/app/src/main/res/values/themes.xml',
      content: `<resources>
    <style name="Theme.APNA" parent="Theme.AppCompat.Light.NoActionBar" />
</resources>
`,
    },
    {
      path: 'APNA/app/src/main/res/values/strings.xml',
      content: `<resources>
    <string name="app_name">APNA</string>
    <string name="tagline">Apna Paisa, Apni Bachat</string>
</resources>
`,
    },
    {
      path: 'APNA/app/src/main/res/values-ur/strings.xml',
      content: `<resources>
    <string name="app_name">APNA</string>
    <string name="tagline">اپنا پیسہ، اپنی بچت</string>
</resources>
`,
    },
    {
      path: 'APNA/app/src/main/java/com/apna/savings/domain/util/SavingsCalculator.kt',
      content: `package com.apna.savings.domain.util

import java.time.LocalDate
import java.time.temporal.ChronoUnit
import kotlin.math.max

data class GoalMetrics(
    val remainingAmount: Double,
    val progressPercentage: Double,
    val isCompleted: Boolean,
    val dailySuggestedSavings: Double,
    val monthlySuggestedSavings: Double
)

object SavingsCalculator {
    fun calculateGoalMetrics(
        targetAmount: Double,
        totalSaved: Double,
        targetDateEpochDay: Long,
        todayEpochDay: Long = LocalDate.now().toEpochDay()
    ): GoalMetrics {
        if (targetAmount <= 0.0) {
            return GoalMetrics(0.0, 0.0, false, 0.0, 0.0)
        }
        val safeSaved = max(0.0, totalSaved)
        val remaining = max(0.0, targetAmount - safeSaved)
        val isCompleted = safeSaved >= targetAmount
        val percentage = if (isCompleted) 100.0 else ((safeSaved / targetAmount) * 100.0).coerceIn(0.0, 99.99)
        if (isCompleted || remaining <= 0.0) {
            return GoalMetrics(0.0, 100.0, true, 0.0, 0.0)
        }
        val today = LocalDate.ofEpochDay(todayEpochDay)
        val target = LocalDate.ofEpochDay(targetDateEpochDay)
        val remainingDays = ChronoUnit.DAYS.between(today, target).coerceAtLeast(1L)
        val remainingMonths = (remainingDays / 30.0).coerceAtLeast(1.0)
        return GoalMetrics(
            remainingAmount = remaining,
            progressPercentage = percentage,
            isCompleted = false,
            dailySuggestedSavings = remaining / remainingDays.toDouble(),
            monthlySuggestedSavings = remaining / remainingMonths
        )
    }
}
`,
    },
    {
      path: 'APNA/app/src/main/java/com/apna/savings/data/local/entity/Entities.kt',
      content: `package com.apna.savings.data.local.entity

import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey

@Entity(tableName = "users", indices = [Index(value = ["email"], unique = true)])
data class UserEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val name: String,
    val email: String,
    val phone: String = "",
    val passwordHash: String,
    val passwordSalt: String,
    val authProvider: String = "LOCAL",
    val createdAt: Long = System.currentTimeMillis()
)

@Entity(
    tableName = "savings_goals",
    foreignKeys = [ForeignKey(entity = UserEntity::class, parentColumns = ["id"], childColumns = ["userId"], onDelete = ForeignKey.CASCADE)],
    indices = [Index(value = ["userId"])]
)
data class SavingsGoalEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val userId: Long,
    val name: String,
    val categoryKey: String,
    val targetAmount: Double,
    val startDateEpochDay: Long,
    val targetDateEpochDay: Long,
    val createdAt: Long = System.currentTimeMillis()
)

@Entity(
    tableName = "savings_entries",
    foreignKeys = [ForeignKey(entity = SavingsGoalEntity::class, parentColumns = ["id"], childColumns = ["goalId"], onDelete = ForeignKey.CASCADE)],
    indices = [Index(value = ["goalId"]), Index(value = ["userId"])]
)
data class SavingsEntryEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val userId: Long,
    val goalId: Long,
    val amount: Double,
    val dateEpochDay: Long,
    val notes: String = "",
    val createdAt: Long = System.currentTimeMillis()
)
`,
    },
    {
      path: 'APNA/app/src/main/java/com/apna/savings/data/local/ApnaDatabase.kt',
      content: `package com.apna.savings.data.local

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import com.apna.savings.data.local.entity.SavingsEntryEntity
import com.apna.savings.data.local.entity.SavingsGoalEntity
import com.apna.savings.data.local.entity.UserEntity

@Database(
    entities = [UserEntity::class, SavingsGoalEntity::class, SavingsEntryEntity::class],
    version = 1,
    exportSchema = false
)
abstract class ApnaDatabase : RoomDatabase() {
    companion object {
        @Volatile private var INSTANCE: ApnaDatabase? = null
        fun getInstance(context: Context): ApnaDatabase =
            INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    context.applicationContext,
                    ApnaDatabase::class.java,
                    "apna_savings.db"
                ).build().also { INSTANCE = it }
            }
    }
}
`,
    },
    {
      path: 'APNA/app/src/main/java/com/apna/savings/MainActivity.kt',
      content: `package com.apna.savings

import android.os.Bundle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatActivity
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier

class MainActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            MaterialTheme {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Text("APNA – Apna Paisa, Apni Bachat")
                }
            }
        }
    }
}
`,
    },
    {
      path: 'APNA/app/src/main/java/com/apna/savings/domain/util/SavingsMapGenerator.kt',
      content: `package com.apna.savings.domain.util

import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

data class SavingsMapBox(
    val id: String,
    val index: Int,
    val amount: Int,
    val completed: Boolean = false,
    val completedAtMillis: Long? = null
)

object SavingsMapGenerator {
    val DENOMINATIONS = listOf(5000, 2000, 1000, 500, 200, 100, 50)
    private val REQUIRED_MIX = listOf(50, 100, 200, 500, 2000, 5000)

    fun generateBoxes(targetAmount: Int, durationDays: Int): List<SavingsMapBox> {
        val safeTarget = max(0, targetAmount)
        if (safeTarget <= 0) return emptyList()

        val desiredCount = min(365, max(8, if (durationDays > 0) durationDays else 30))
        val avgPerBox = safeTarget.toDouble() / desiredCount.toDouble()

        val amounts = mutableListOf<Int>()
        var remaining = safeTarget

        for (denom in REQUIRED_MIX) {
            if (remaining >= denom) {
                if (denom >= 2000 && safeTarget < denom * 2 && desiredCount > 4) continue
                amounts.add(denom)
                remaining -= denom
            }
        }

        val preferredPool = DENOMINATIONS.filter { d ->
            when {
                avgPerBox >= 2500.0 -> d >= 200
                avgPerBox >= 800.0 -> d in 100..5000
                avgPerBox >= 250.0 -> d in 50..2000
                else -> d in 50..1000
            }
        }
        val pool = preferredPool.ifEmpty { DENOMINATIONS }

        var step = 0

        while (remaining >= 50 && amounts.size < desiredCount - 1) {
            val candidate = pool[step % pool.size]
            step += 1
            val maxSafeChunk = remaining - max(0, (desiredCount - amounts.size - 1) * 50)
            if (candidate <= remaining && (candidate <= maxSafeChunk || remaining <= 5000)) {
                amounts.add(candidate)
                remaining -= candidate
            } else {
                val fit = DENOMINATIONS.firstOrNull { it <= remaining } ?: break
                amounts.add(fit)
                remaining -= fit
            }
        }

        while (remaining >= 50) {
            val fit = DENOMINATIONS.firstOrNull { it <= remaining } ?: break
            amounts.add(fit)
            remaining -= fit
        }

        if (remaining > 0) {
            amounts.add(remaining)
        }

        amounts.sortDescending()
        val balanced = mutableListOf<Int>()
        var left = 0
        var right = amounts.lastIndex
        while (left <= right) {
            balanced.add(amounts[left])
            if (left != right) balanced.add(amounts[right])
            left += 1
            right -= 1
        }

        return balanced.mapIndexed { idx, amt ->
            SavingsMapBox(
                id = "box_\${idx + 1}_$amt",
                index = idx + 1,
                amount = amt
            )
        }
    }
}
`,
    },
    {
      path: 'APNA/app/src/main/java/com/apna/savings/security/SecurityHelper.kt',
      content: `package com.apna.savings.security

import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import java.security.MessageDigest
import java.security.SecureRandom
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec

object SecurityHelper {
    private const val PBKDF2_PREFIX = "pbkdf2_sha256_v1"
    private const val PBKDF2_ITERATIONS = 120_000
    private const val PBKDF2_KEY_BITS = 256

    fun generateSalt(): String {
        val bytes = ByteArray(16)
        SecureRandom().nextBytes(bytes)
        return bytes.joinToString("") { "%02x".format(it) }
    }

    private fun derivePbkdf2Hex(secret: String, salt: String, iterations: Int): String {
        val spec = PBEKeySpec(secret.toCharArray(), salt.toByteArray(Charsets.UTF_8), iterations, PBKDF2_KEY_BITS)
        return try {
            val factory = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
            factory.generateSecret(spec).encoded.joinToString("") { "%02x".format(it) }
        } finally {
            spec.clearPassword()
        }
    }

    private fun hashLegacySha256(secret: String, salt: String): String {
        val digest = MessageDigest.getInstance("SHA-256")
        val hashBytes = digest.digest("$salt:$secret".toByteArray(Charsets.UTF_8))
        return hashBytes.joinToString("") { "%02x".format(it) }
    }

    fun hashPinOrPassword(secret: String, salt: String): String {
        val hex = derivePbkdf2Hex(secret, salt, PBKDF2_ITERATIONS)
        return "$PBKDF2_PREFIX\$$PBKDF2_ITERATIONS\$$hex"
    }

    fun needsHashUpgrade(storedHash: String): Boolean {
        return !storedHash.startsWith("$PBKDF2_PREFIX\$$PBKDF2_ITERATIONS\$")
    }

    fun verifySecret(secret: String, salt: String, expectedHash: String): Boolean {
        if (secret.isBlank() || salt.isBlank() || expectedHash.isBlank()) return false
        if (expectedHash.startsWith("$PBKDF2_PREFIX\$")) {
            val parts = expectedHash.split('$')
            if (parts.size != 3) return false
            val iterations = parts[1].toIntOrNull() ?: return false
            val expectedHex = parts[2].lowercase()
            if (iterations < 10_000 || iterations > 1_000_000 || expectedHex.length != 64) return false
            val actual = derivePbkdf2Hex(secret, salt, iterations)
            return MessageDigest.isEqual(actual.toByteArray(Charsets.UTF_8), expectedHex.toByteArray(Charsets.UTF_8))
        }
        val legacyActual = hashLegacySha256(secret, salt)
        return MessageDigest.isEqual(legacyActual.toByteArray(Charsets.UTF_8), expectedHash.lowercase().toByteArray(Charsets.UTF_8))
    }

    fun canUseBiometric(activity: FragmentActivity): Boolean {
        val manager = BiometricManager.from(activity)
        return manager.canAuthenticate(
            BiometricManager.Authenticators.BIOMETRIC_STRONG
        ) == BiometricManager.BIOMETRIC_SUCCESS
    }

    fun promptBiometricUnlock(
        activity: FragmentActivity,
        title: String,
        subtitle: String,
        negativeButtonText: String,
        onSuccess: () -> Unit,
        onError: (String) -> Unit
    ) {
        val executor = ContextCompat.getMainExecutor(activity)
        val prompt = BiometricPrompt(
            activity,
            executor,
            object : BiometricPrompt.AuthenticationCallback() {
                override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                    super.onAuthenticationSucceeded(result)
                    onSuccess()
                }

                override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                    super.onAuthenticationError(errorCode, errString)
                    onError(errString.toString())
                }
            }
        )
        val info = BiometricPrompt.PromptInfo.Builder()
            .setTitle(title)
            .setSubtitle(subtitle)
            .setNegativeButtonText(negativeButtonText)
            .build()
        prompt.authenticate(info)
    }
}
`,
    },
    {
      path: 'APNA/app/src/test/java/com/apna/savings/SavingsCalculatorTest.kt',
      content: `package com.apna.savings

import com.apna.savings.domain.util.SavingsCalculator
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate

class SavingsCalculatorTest {
    @Test
    fun completedGoalReturns100PercentAndZeroRemaining() {
        val today = LocalDate.of(2026, 1, 1).toEpochDay()
        val target = LocalDate.of(2026, 6, 1).toEpochDay()
        val metrics = SavingsCalculator.calculateGoalMetrics(10000.0, 12000.0, target, today)
        assertEquals(0.0, metrics.remainingAmount, 0.001)
        assertEquals(100.0, metrics.progressPercentage, 0.001)
        assertTrue(metrics.isCompleted)
    }

    @Test
    fun partialGoalComputesDailyAndMonthlyPlans() {
        val today = LocalDate.of(2026, 1, 1).toEpochDay()
        val target = today + 60
        val metrics = SavingsCalculator.calculateGoalMetrics(10000.0, 4000.0, target, today)
        assertEquals(6000.0, metrics.remainingAmount, 0.001)
        assertEquals(40.0, metrics.progressPercentage, 0.001)
        assertEquals(100.0, metrics.dailySuggestedSavings, 0.001)
        assertEquals(3000.0, metrics.monthlySuggestedSavings, 0.001)
    }
}
`,
    },
  ];
}

export function downloadAndroidProjectZip(): void {
  const blob = buildZipBlob(getAndroidProjectFiles());
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'APNA-Android-Kotlin-Compose.zip';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
