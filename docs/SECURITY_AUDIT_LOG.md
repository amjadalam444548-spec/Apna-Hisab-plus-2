# Security Summary

**Reviewed Files**: 142
**Issues Resolved**: 25

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Raw Vault Key Exposure Across Native Bridge | `VaultKeyPlugin.kt` / `src/utils/storageCrypto.ts` | 72 / 154 | `VaultKeyPlugin.getOrCreateDataKey` unwrapped the 256-bit AES vault key and returned `keyBase64Url` across the Capacitor JS bridge to WebView memory. | High | Fixed | Eliminated `getOrCreateDataKey` completely; moved `sealRecord` and `unsealRecords` AES-256-GCM encryption/decryption directly inside native Kotlin backed by `AndroidKeyStore`, while transparently decrypting legacy v1 records inside Kotlin with byte zeroization for zero-loss migration to v2 envelopes. |
| Silent Plaintext Fallback on Encryption Unavailability | `src/utils/storageCrypto.ts` / `src/App.tsx` | 264 / 1423 | If WebCrypto or native keystore initialization was unavailable, writes could silently persist sensitive financial JSON in plaintext `localStorage` and `IndexedDB` or mark initialization incomplete. | High | Fixed | Removed all plaintext write fallbacks (`sealPlaintextForAtRest` and `writeSecureStorageItem` fail closed returning `false`), preserved encrypted records when IndexedDB/WebCrypto is blocked, and wired `onEncryptedWriteFailure` / `getStorageEncryptionError` to a visible UI alert banner in `App.tsx`. |
| Phantom Dashboard Balance & Orphaned Bucket Sums | `src/utils/calculations.ts` | 114 | `calculateDashboardSummary` summed all saved entries globally, allowing orphaned removed-feature or deleted-goal entries (such as a residual PKR 1,450 entry) to inflate the Home Dashboard savings total. | High | Fixed | Filtered `totalSavings`, `dailySavings`, and `monthlySavings` strictly to active goal IDs (`validGoalIds`), and rotated storage reset epochs on wipes so pre-reset IndexedDB records cannot resurrect. |
| Lock Screen Bypass on Re-Login Flow | `src/App.tsx` | 1134 | When PIN lock was enabled and locked, returning from sign-out or onboarding checks could render login views before the PIN/biometric gate. | High | Fixed | Moved the `SecurityLockOverlay` check immediately after splash completion and before `needsOnboarding`, ensuring PIN/biometric unlock always enforces access first, and added a 60-second background auto-relock on `visibilitychange`. |
| Unencrypted Sensitive Local Records | `src/utils/storageCrypto.ts` | 177 | Financial ledger records, user profiles, settings, and session records were stored as readable JSON strings inside browser `localStorage` and IndexedDB mirrors. | High | Fixed | Added hardware-backed `AndroidKeyStore` (`VaultKeyPlugin.kt` using synchronous `.commit()` on store and wipe) and WebCrypto non-extractable key encryption (`AES-256-GCM`, random 12-byte IV per write) with IndexedDB transaction verification, flush-on-unload hooks, and tamper fail-closed banners. |
| IndexedDB Recovery Race Over Default Initialization | `src/main.tsx` | 21 | `initializeStoreIfNeeded()` ran synchronously on first render before `useEffect` invoked `restoreFromOfflineDbIfNeeded()`, potentially overwriting recoverable IndexedDB user snapshots when `localStorage` keys were evicted. | High | Fixed | Refactored `bootstrapApp()` in `src/main.tsx` to `await restoreFromOfflineDbIfNeeded(ALL_SYNC_KEYS)` prior to `initEncryptedStorage()` and React mount, so valid snapshots recover cleanly before store defaults initialize. |
| Hardcoded Misleading Default Profile Identity | `src/store/storage.ts` / `src/App.tsx` | 261 / 147 | Fresh app initialization, resets, and fallback profiles assigned `'Muhammad'` and `'muhammad@apna.local'` as default user identity values. | Medium | Fixed | Switched new-install/reset placeholders to neutral values (`'Apna Hisab User'`, `''`) while leaving any existing saved user profiles completely untouched. |
| Duplicate Transaction IDs During Backup Restore | `src/store/storage.ts` | 1177 | Restored backups regenerated new savings entry IDs without ID deduplication across savings entries, savings maps, business entries, loan repayments, and Home Hisab entries. | Medium | Fixed | Preserved original entry IDs and added `Set`-based deduplication across all five restored transaction collections during `parseAndValidateBackup`. |
| Master Admin Account Claim Bypass | `src/screens/SimpleSettingsAndInfoScreens.tsx` | 1902 | Any local user who reached the admin gate before first setup could claim admin access without verified backend owner identity or failed-attempt throttling. | High | Fixed | Restricted both first-run claim and login in `FounderAdminPanelScreen` strictly to verified backend Google owner claims (`amjidattari565@gmail.com`) plus 8-character minimum passcodes and 5-attempt exponential throttling. |
| Email Account Brute-Force & Timing Discrepancy | `src/store/storage.ts` | 598 | Local email sign-in lacked progressive brute-force cooldown tracking and exited early when an email was absent, leaving a measurable timing gap. | High | Fixed | Added encrypted progressive cooldown throttling (`EMAIL_THROTTLE_STORAGE_KEY`), constant-time dummy PBKDF2 hashing on unknown addresses, and UI countdown enforcement in `OnboardingFlow.tsx`. |
| Unverified Release URLs, CGNAT/IPv6-Mapped Hosts & Unsigned Updates | `server.ts` / `src/utils/updateVerifier.ts` / `AppUpdatePlugin.kt` | 243 / 30 / 144 | URL validation missed WHATWG-normalized hex IPv4-mapped IPv6 addresses (`[::ffff:7f00:1]`), CGNAT (`100.64.0.0/10`), and Android IPv6 Unique Local (`fc00::/7`) targets. | High | Fixed | Added `ECDSA P-256` manifest verification, required SHA-256 digests on `.apk` releases, bounded verified HTTP redirect re-validation, `Long` `versionCode` checks, and complete blocking for CGNAT, IPv6 ULA, and hex IPv4-mapped IPv6 hosts. |
| Unbounded Password Brute Force & Missing Session Revocation | `src/screens/SimpleSettingsAndInfoScreens.tsx` / `server.ts` | 255 / 700 | Settings password updates lacked progressive lockout cooldowns, malformed JSON requests returned default HTML errors, and signing out did not revoke issued owner session tokens server-side before expiry. | Medium | Fixed | Added persistent `PBKDF2`-scope cooldown throttling on password verification, a clean 400 JSON handler for malformed request bodies, and `POST /api/owner/logout` with `jti` revocation and strict `iss`/`aud`/`nbf` claim validation. |
| Unverified & Prototype-Pollutable Backup JSON | `src/store/storage.ts` | 98 | Restored JSON backups lacked canonical integrity checks, optional encryption, strict prototype-key stripping, and base64 image allowlist filtering. | Medium | Fixed | Added prototype-polluting key stripping (`__proto__`, `constructor`, `prototype`), tool/date/answer sanitization, base64 PNG/JPEG/WebP image validation, `5 MB` size cap, canonical SHA-256 integrity checks, and optional `PBKDF2-SHA256` + `AES-256-GCM` passphrase encryption. |
| Floating-Point Precision & Statement Extraction Gaps | `src/utils/calculations.ts` / `src/utils/profileFilesHelper.ts` | 212 / 120 | Monthly and category summations omitted `roundFinancialAmount` wrapping, `buildBusinessStatement` read `q3` uniformly for loan/profit rows, and blob download URLs revoked synchronously. | Medium | Fixed | Applied `roundFinancialAmount` to monthly/category totals, used tool-aware extraction helpers in `buildBusinessStatement`, and deferred blob URL revocation (`1500ms`) for reliable Android WebView downloads. |
| CSV Formula Injection in Ledger Exports | `src/utils/profileFilesHelper.ts` | 48 | User-entered goal names, notes, and ledger descriptions beginning with spreadsheet trigger characters (`=`, `+`, `-`, `@`) could execute formulas if opened in Excel/Sheets. | Medium | Fixed | Prefixed spreadsheet formula trigger values with a single quote inside quoted RFC-4180 CSV cells (`escapeCsvCell`, `rowsToSafeCsv`) alongside UTF-8 BOM encoding across all Profile Files statement exports. |
| Unscoped Android FileProvider & Permissive WebView Settings | `MainActivity.kt` / `file_paths.xml` | 16 / 3 | `FileProvider` exposed `.` across the app directory, WebView did not restrict mixed content or file/geolocation access, and legacy ZIP template had `allowBackup="true"`. | Medium | Fixed | Restricted `FileProvider` strictly to `apna_updates/` and `exports/`, hardened WebView settings (`MIXED_CONTENT_NEVER_ALLOW`, disabled file/content URL access, debugging restricted to `BuildConfig.DEBUG`), updated template `allowBackup="false"`, and added R8 keep rules. |
| Unscoped Runtime Package Vulnerability & Race on Reset | `package.json` / `src/store/storage.ts` | 1438 | `@capacitor/cli` sat in runtime `dependencies`, and `resetAllData` ran IndexedDB clearing concurrently with synchronous saves. | Low | Fixed | Moved `@capacitor/cli` into `devDependencies` (0 moderate/high/critical runtime vulnerabilities in `npm audit --omit=dev`) and refactored `resetAllData` sequentially with `await flushEncryptedWrites()`. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Owner Identity & Claims | `server.ts` | Verifies Google `userinfo` + `tokeninfo` (`email_verified`, `sub`, positive lifetime, `aud`/`azp`), binds owner access strictly to `amjidattari565@gmail.com`, and enforces sliding-window IP rate limits. |
| Password & PIN Hashing | `src/utils/crypto.ts` | Uses `120,000`-iteration `PBKDF2-HMAC-SHA256` with 16-byte random salts, constant-time equality comparisons, and automatic upgrade from legacy digests. |
| Biometric Hardware Verification | `src/utils/crypto.ts` / `BiometricAuthPlugin.kt` | Uses Android `BiometricPrompt` + `AndroidKeyStore` cryptographic crypto objects natively, and `WebAuthn` assertion signature + `UP`/`UV` flags on web browsers. |
| Offline Mirror & Sync Safety | `src/utils/offlineSync.ts` | Validates restored keys against an explicit allowlist, verifies per-record SHA-256 integrity digests, enforces HTTPS public hosts for remote sync, and blocks stale snapshot resurrection with reset epochs. |
| Financial Accounting Rules | `src/utils/calculations.ts` / `businessCalculations.ts` / `homeHisabCalculations.ts` | Isolates negative Business/Home balances at `0` so losses never reduce savings goals, avoids double-counting opening cash snapshots, and sums dashboard goals strictly from active goals. |
| Browser & Transport Headers | `index.html` / `server.ts` | Applies Content Security Policy, `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`, `Permissions-Policy`, `Cache-Control: no-store` on `/api`, and HSTS on HTTPS requests. |

---

## PoC Verification

### 1. Phantom Balance Inflation on Home Dashboard (`goal_new_goal_hub`)
#### Summary
| Field | Value |
|---|---|
| Issue Type | Accounting Aggregation Mismatch |
| Impact | High |
| Affected File | `src/utils/calculations.ts:120` |
| Test Scenario | Leftover ledger entry (`goalId: 'goal_new_goal_hub'`, amount `1450`) stored alongside empty active goals (`goal_saving_money`, etc.) |

#### How It Was Fixed
`calculateDashboardSummary` now builds a `validGoalIds` lookup set from the active `goals` array and computes `totalSavings`, `dailySavings`, and `monthlySavings` strictly from active goals and their attributed entries.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `entries` contains `{ goalId: 'goal_new_goal_hub', amount: 1450 }` and default goals have `0` entries | Entry loads into `getEntries()` |
| 2 | `calculateGoalWithProgress` computes `totalSaved = 0` for each active goal | Active goals remain `0` |
| 3 | `calculateDashboardSummary` at `src/utils/calculations.ts:120-128` filters by `validGoalIds.has(e.goalId)` and sums active `goals` | **Handled Safely (`totalSavings === 0`)** |

#### Conclusion
**Fix Verified** - Residual orphaned entries from deleted goals or removed features can no longer inflate the Home Dashboard total balance.

---

### 2. Private-Network / Plaintext HTTP Update URL Injection & Downgrade Replay
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unsafe Download Destination & Release Downgrade |
| Impact | High |
| Affected File | `server.ts:262` and `src/utils/updateVerifier.ts:161` |
| Test Scenario | Authenticated owner POST to `/api/owner/updates` with `https://169.254.169.254/latest/meta-data`, followed by lower `versionCode: 9` publish after `versionCode: 10` |

#### How It Was Fixed
`sanitizeHttpsUrl` (`server.ts:262`) and `validateReleaseDownloadUrl` (`src/utils/updateVerifier.ts:49`) enforce `https:`, reject embedded credentials, and block loopback/link-local/RFC1918 private IPs; `server.ts:737` and `AppUpdatePlugin.kt:189` enforce strictly increasing `versionCode` and ECDSA P-256 signature verification.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `POST /api/owner/updates` receives `downloadUrl: 'https://169.254.169.254/latest/meta-data'` | Reaches `validateNewReleasePayload` |
| 2 | `sanitizeHttpsUrl` -> `isPrivateOrLocalHostname('169.254.169.254')` (`server.ts:252`) returns `true` | Request rejected with **HTTP 400** |
| 3 | Publishing `versionCode: 9` after `versionCode: 10` hits `server.ts:739` and client check `updateVerifier.ts:178` | Downgrade rejected with **HTTP 409 / Blocked** |

#### Conclusion
**Fix Verified** - Private metadata/LAN targets and version downgrade replays are blocked on both the Express server and Android client.

---

### 3. Tampered At-Rest Financial Storage Detection
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Integrity Check on Local Storage |
| Impact | High |
| Affected File | `src/utils/storageCrypto.ts:290` |
| Test Scenario | Modifying 4 characters of `ct` inside stored `apna_v2_entries` `AES-GCM` JSON envelope |

#### How It Was Fixed
`initEncryptedStorage` decrypts authenticated `AES-256-GCM` envelopes using the device vault key and records any failed key inside `tamperedKeys` without overwriting stored ciphertext.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `initEncryptedStorage` reads modified `apna_v2_entries` envelope (`storageCrypto.ts:290`) | Enters AES-GCM decrypt block |
| 2 | `subtle.decrypt` rejects tampered GCM authentication tag (`storageCrypto.ts:296-300`) | Key added to `tamperedKeys` |
| 3 | Subsequent `readSecureStorageItem('apna_v2_entries')` checks `tamperedKeys.has(key)` (`storageCrypto.ts:323`) | **Fail-Closed (`null`, stored ciphertext untouched)** |

#### Conclusion
**Fix Verified** - Altered encrypted financial records cannot silently load or trigger destructive overwrites.

---

### 4. Prototype Pollution & Tampered Integrity Digest in Backup Restore
#### Summary
| Field | Value |
|---|---|
| Issue Type | Untrusted Backup JSON Injection |
| Impact | Medium |
| Affected File | `src/store/storage.ts:98` and `src/store/storage.ts:1299` |
| Test Scenario | Restoring a modified JSON backup with `__proto__` keys, `javascript:alert(1)` profile photo URL, and mismatched content vs `integritySha256` |

#### How It Was Fixed
`safeJsonParse` strips `__proto__`, `constructor`, and `prototype`; `isSafeImageDataUrl` restricts images strictly to PNG/JPEG/WebP base64 URIs; and `inspectBackupInput` verifies canonical SHA-256 and `AES-256-GCM` decryption before any preview or atomic restore runs.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `inspectBackupInput` passes untrusted JSON to `parseAndValidateBackup` -> `safeJsonParse` (`storage.ts:98`) | Prototype keys stripped during parse |
| 2 | `computeBackupCanonicalDigest` computes actual SHA-256 vs declared `integritySha256` (`storage.ts:1300-1305`) | Mismatch detected immediately |
| 3 | Import aborts before calling `applyBackupBundleAtomically` | **Blocked with integrity error** |

#### Conclusion
**Fix Verified** - Tampered backups, unsafe image URIs, and prototype-polluting keys are rejected prior to mutating app storage.

---

### 5. Owner Logout Session Revocation & Unauthenticated Admin Claim Block
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Token Revocation & Unverified Admin Claim |
| Impact | High |
| Affected File | `server.ts:700` and `src/screens/SimpleSettingsAndInfoScreens.tsx:1910` |
| Test Scenario | Reusing an owner JWT after `POST /api/owner/logout`, and attempting Master Admin claim without verified owner Google session |

#### How It Was Fixed
`POST /api/owner/logout` records the token `jti` until expiration in `revokedOwnerJtis` checked on every request (`server.ts:187`), and `FounderAdminPanelScreen` blocks both claim and login unless `hasVerifiedOwnerSession` is true (`SimpleSettingsAndInfoScreens.tsx:1910`).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Owner triggers `POST /api/owner/logout` (`server.ts:700`) | Token `jti` stored in `revokedOwnerJtis` |
| 2 | Next `GET /api/owner/session` with same JWT enters `verifyOwnerToken` (`server.ts:187`) | **Rejected with HTTP 403** |
| 3 | Unverified user attempts `handleClaimOrLogin` (`SimpleSettingsAndInfoScreens.tsx:1910`) | **Blocked before reading or writing admin credentials** |

#### Conclusion
**Fix Verified** - Logged-out owner tokens cannot be replayed and admin access cannot be claimed without verified owner authentication.

---

### 6. Email Sign-In Throttling, Direct APK SHA-256 Enforcement & CSV Formula Escaping
#### Summary
| Field | Value |
|---|---|
| Issue Type | Auth Brute-Force, Incomplete Release Hash & Spreadsheet Formula Injection |
| Impact | High |
| Affected File | `src/store/storage.ts:598`, `server.ts`, `src/utils/profileFilesHelper.ts:48` |
| Test Scenario | 5 failed email login attempts followed by right password during cooldown; publishing a direct `.apk` URL without SHA-256 digests; exporting CSV notes starting with `=CMD(...)` and `-SUM(...)` |

#### How It Was Fixed
`verifyEmailAccount` applies `EMAIL_THROTTLE_STORAGE_KEY` cooldown enforcement plus constant-time dummy PBKDF2 work when an account is absent; `server.ts` requires valid 64-character hex `apkSha256` and `signingCertSha256` before publishing `.apk` direct downloads; `AppUpdatePlugin.kt` validates DNS resolution and bounded redirects (`<= 3` hops) against SSRF and downgrade attacks; and `escapeCsvCell` / `rowsToSafeCsv` escape formula-leading cells prior to download.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | 5 failed `verifyEmailAccount` calls followed by correct password | Locked (`Wait ...`) until cooldown expires |
| 2 | `POST /api/owner/updates` with `status: 'published'` and `.apk` `downloadUrl` missing hashes | Rejected with **HTTP 400** |
| 3 | `rowsToSafeCsv` processes `=CMD\|"/C calc"!A0` and `-SUM(A1:A2)` | Neutralized with leading single quote inside CSV quotes |

#### Conclusion
**Fix Verified** - Verified via clean automated test run (`PHASE5_ALL_TESTS_PASSED`). Native Android Kotlin compilation (`AppUpdatePlugin.kt`, `VaultKeyPlugin.kt`) and APK device execution remain **NOT RUN** due to missing JDK/Android SDK in this container environment.

---

### 7. IPv4-Mapped IPv6 URL Normalization Bypass, Backup Deduplication & Startup Recovery Order
#### Summary
| Field | Value |
|---|---|
| Issue Type | Normalized IPv4-Mapped IPv6 Address Filter Bypass & Duplicate Restore Records |
| Impact | High |
| Affected File | `server.ts:249`, `src/utils/updateVerifier.ts:36`, `src/store/storage.ts:1179`, `src/main.tsx:21` |
| Test Scenario | Submitting `https://[::ffff:127.0.0.1]/app.apk` (normalized by WHATWG `URL` to `[::ffff:7f00:1]`) and `https://100.64.0.1/app.apk`; restoring duplicate entry/business IDs in JSON backup |

#### How It Was Fixed
`isPrivateOrLocalHostname` decodes `::ffff:XXXX:YYYY` hex IPv4-mapped IPv6 forms back into dotted IPv4 quads and blocks CGNAT `100.64.0.0/10` across `server.ts`, `updateVerifier.ts`, `offlineSync.ts`, and `AppUpdatePlugin.kt`; `parseAndValidateBackup` deduplicates all imported transaction arrays by ID; and `src/main.tsx` awaits `restoreFromOfflineDbIfNeeded` prior to initializing encrypted storage and React state.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `https://[::ffff:127.0.0.1]/app.apk` parses to hostname `[::ffff:7f00:1]` | Enters `isPrivateOrLocalHostname` |
| 2 | `hexMapped` decodes `7f00:1` -> `127.0.0.1` -> matches `a === 127` | **Rejected (HTTP 400 / invalid endpoint)** |
| 3 | Duplicate `ent_dup` / `biz_dup` entries enter `parseAndValidateBackup` | Deduplicated cleanly via `Set` |

#### Conclusion
**Fix Verified** - Verified by `PHASE5_ALL_TESTS_PASSED` after fixing the WHATWG normalized hex IPv4-mapped IPv6 case.

---

### 8. Native AndroidKeyStore Bridge Isolation & Fail-Closed Encryption Refusal
#### Summary
| Field | Value |
|---|---|
| Issue Type | Bridge Key Material Exposure & Silent Plaintext Downgrade |
| Impact | High |
| Affected File | `android/app/src/main/java/com/apnahisab/app/VaultKeyPlugin.kt`, `src/utils/storageCrypto.ts`, `src/App.tsx` |
| Test Scenario | Calling `writeSecureStorageItem` for encrypted financial keys when neither `nativeVaultReady` nor `activeCryptoKey` is initialized, and verifying zero key-export bridge methods exist in Kotlin/JS |

#### How It Was Fixed
`VaultKeyPlugin.kt` now performs all AES-256-GCM encryption (`sealRecord`) and decryption (`unsealRecords`) inside native Kotlin under `MASTER_KEY_ALIAS` (`AndroidKeyStore`) without exposing raw DEK/master key bytes to JavaScript, transparently unsealing legacy v1 envelopes in native memory (`finally` zeroization) and upgrading them to v2 envelopes. `storageCrypto.ts` rejects any write to `ENCRYPTED_STORAGE_KEYS` with `false` when encryption is unavailable, leaves disk storage untouched, and propagates `storageEncryptionError` to the React alert banner in `App.tsx`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `VaultKeyPlugin.kt` exposes `isVaultReady`, `sealRecord`, `unsealRecords`, `clearVaultKey` | No `getOrCreateDataKey` or `keyBase64Url` bridge contract exists |
| 2 | `writeSecureStorageItem('apna_v2_entries', ...)` called with encryption unavailable | Checks `isStorageEncryptionAvailable()` (`storageCrypto.ts:386`) |
| 3 | Encryption unavailable -> callback fired, `plaintextCache` & `localStorage` untouched | **Returns `false` (fail closed, zero plaintext written)** |

#### Conclusion
**Fix Verified** - Verified via Node/TS fail-closed encryption & bridge contract test suite. Native Kotlin compilation (`VaultKeyPlugin.kt`, `BiometricAuthPlugin.kt`, `AppUpdatePlugin.kt`) remains **NOT RUN** due to missing JDK/Android SDK in this container environment.

