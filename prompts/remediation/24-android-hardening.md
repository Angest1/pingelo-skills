# Remediation 24: Android app hardening, privacy and distribution

Controls: OPS-03.1 to OPS-03.14 | Skill: `.agents/skills/android-hardening/SKILL.md`

Goal: a hardened release build with no embedded secrets, safe deep links, compliant location tracking, correct consent and ads configuration, and a safe sideload distribution process.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/24-android-hardening-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze

1. Read `AndroidManifest.xml`, `network_security_config.xml`, `build.gradle(.kts)` for each module, proguard rules, signing configuration and CI release scripts.
2. Check flags: `debuggable`, `allowBackup`, cleartext traffic, exported components, intent filters and deep links (`autoVerify`, `assetlinks.json`), permissions and foreground service types.
3. Search for secrets: `rg -n "API_KEY|SECRET|TOKEN|password|http://" app/src`, `BuildConfig` fields, `strings.xml`, assets; if tooling exists, decompile the release APK and search strings.
4. Check storage of tokens and personal data (plain SharedPreferences, files, logs) and release logging.
5. Location: permissions requested, background location, foreground service notification, stop behavior, battery handling, rationale UI, retention on the backend.
6. SDK inventory: ads, analytics, crash, maps; initialization order versus consent; child-directed and under-age settings; privacy policy link; in-app account deletion; credits screen for map and GTFS licenses.
7. Distribution: how the APK is delivered, signing key storage, checksum publication, update and minimum-version mechanism.

## Step 2: Fix

1. Manifest and network config: debuggable off, backup off or restricted, cleartext off, no user CA trust in release, explicit `exported` on every component.
2. Deep links: verified App Links; treat every parameter as untrusted and validate it against the server before acting.
3. Remove embedded secrets; use backend-issued short-lived tokens; keep signing material and `local.properties` out of git.
4. Store tokens in Keystore-backed encrypted storage; strip token and coordinate logging in release builds; enable R8 shrink and obfuscation.
5. Location tracking: minimum permissions, foreground service of type `location` with a persistent notification and stop action, stop at session end, rationale screen first.
6. Consent and ads: initialize analytics, crash and ad SDKs only after consent where required; apply the age policy flags (see `01-age-gate`); add the in-app privacy policy link, account deletion path and credits screen.
7. WebViews: disable file access and unneeded JavaScript bridges; allowlist origins.
8. Distribution: HTTPS download with a published SHA-256 checksum, minimum-version enforcement via an API endpoint and a server-side kill switch for compromised builds, documented key custody with an offline backup.
9. Add Gradle dependency verification and a vulnerability check job.

## Step 3: Verify

- Release build decompiled: no secrets, no debug flags; cleartext request fails.
- Crafted deep link with hostile parameters is rejected without a crash.
- Location indicator appears while tracking and disappears when the session ends.
- Tests for the update gate and the consent gate.

## Human actions required

- Back up the signing key offline; if publishing on Play later, complete the declarations (data safety, background location, target audience) and review current store requirements at submission time.

## Done when

The release build passes the checks above and the distribution procedure is documented.
