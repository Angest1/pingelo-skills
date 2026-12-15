# Remediation 18: Object storage and uploads

Controls: SEC-08.1 to SEC-08.9 | Skill: `.agents/skills/storage-uploads/SKILL.md`

Goal: private buckets, validated uploads, safe delivery, tenant prefixes, and complete deletion.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/18-storage-uploads-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze

1. Find all upload handlers, presigned URL issuers, download endpoints and bucket configuration (S3, MinIO, local disk).
2. Check bucket policy and ACLs, listing, public access, CORS, encryption, versioning, lifecycle, TLS-only policy. Try anonymous access to a known key and the bucket root where a test environment exists.
3. Check validation: size, count, MIME by magic bytes, extension handling, image dimension limits, SVG and HTML handling, archive handling, antivirus.
4. Check key naming: random, tenant-prefixed, no personal data or user-supplied path parts.
5. Check delivery: separate cookieless domain, `nosniff`, `Content-Disposition`, CSP sandbox.
6. Check deletion: record delete triggers object delete; account deletion includes storage; orphan handling.
7. Check quotas and upload rate limits; EXIF handling on images (GPS metadata).
8. MinIO or similar: network exposure, credentials, per-app keys.

## Step 2: Fix

1. Make buckets private; deny public ACLs; disable listing; require TLS; enable server-side encryption.
2. Presigned URLs with short expiry (15 minutes or less) and `content-length-range` and content-type conditions; or authenticated streaming through the app.
3. Validate on the server: magic-byte MIME allowlist, size caps, dimension caps; re-encode images and strip EXIF; reject or sanitize SVG and HTML; treat PDFs and Office files as untrusted.
4. Switch to random object keys under `tenants/{id}/`; stop using user filenames in paths.
5. Serve user content from a separate cookieless domain with strict headers.
6. Implement delete-with-record and an orphan sweeper job; extend account deletion to storage.
7. Add per-tenant and per-plan quotas and upload rate limits; add antivirus scanning for files shared between users where practical.
8. Tighten bucket CORS to exact origins.

## Step 3: Verify

- Anonymous GET of a private object returns 403; listing is denied.
- Malicious fixtures (HTML renamed `.png`, SVG with script, 50-megapixel image, traversal filename) are rejected or neutralized; output images have no EXIF.
- Deleting a test user removes its objects.

## Human actions required

- Apply bucket policy changes in the provider console or MinIO admin with proper credentials; provide exact commands.

## Done when

No object is publicly readable by default and every upload path validates and constrains its input.
