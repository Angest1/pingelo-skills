# Greenfield Project Walkthrough: Building an URL Shortener Service

> **An end-to-end example demonstrating how to build a software system from scratch using `pingelo-skills` and Specification-Driven Development (SDD).**

---

## Scenario Overview

A developer wants to build a fast, secure, and reliable **URL Shortener Service** from scratch. This walkthrough demonstrates how an AI coding agent or engineering team applies `pingelo-skills` across every stage of the lifecycle.

---

## Step 1: Project Discovery & Setup

### Action:
1. Initialize the new repository and adopt `pingelo-skills`:
   ```bash
   mkdir url-shortener && cd url-shortener
   git init
   bash /path/to/pingelo-skills/scripts/install.sh --target . --agents-md
   ```
2. Run `.agents/skills/project-discovery` to inspect environment tools. Suppose the team selects **Rust** with `cargo` (or TypeScript with `pnpm`, or Python with `FastAPI`).

---

## Step 2: Requirements Analysis (`.agents/skills/requirements`)

Author `docs/requirements.md` from `templates/requirements.md`:

- **User Story 1**: As an API user, I want to submit a long URL and receive a unique short code, so that I can share compact links.
- **User Story 2**: As a web user, I want to visit `http://short.url/:code` and be redirected via HTTP 307 to the original URL.
- **Non-Functional Requirements**:
  - P95 latency < 20ms for redirection.
  - Short code collision probability < 0.0001% using Base62 encoding.
  - Fail-closed validation: reject malformed URLs and malicious schemes (`javascript:`, `file:`).
- **Acceptance Criteria**:
  - Given a valid URL `https://example.com/long-page`, when `POST /api/v1/shorten` is called, return HTTP 201 with `{"code": "aB3x9Z", "short_url": "https://short.url/aB3x9Z"}`.
  - Given non-existent code `zzzzzz`, when `GET /:code` is called, return HTTP 404 with standard error payload.

---

## Step 3: Technical Specification (`.agents/skills/specification`)

Author `docs/specs/SPEC.md` from `templates/specification.md`:

### Domain Model: `ShortLink`
- `id`: UUID v4
- `code`: String (6..10 alphanumeric chars, unique index)
- `original_url`: String (max 2048 chars, valid HTTP/HTTPS URL)
- `created_at`: UTC Timestamp
- `clicks_count`: Integer (atomic counter)

### API Contracts
- `POST /api/v1/shorten`: Input `{ "url": "string (1..2048 chars)" }` → Output 201 `{ "code": "string", "url": "string" }`
- `GET /:code`: Parameter `code` → Output 307 Redirect (Header `Location`) OR 404 `{ "error": { "code": "NOT_FOUND" } }`

---

## Step 4: System Architecture & ADR (`.agents/skills/architecture`)

Author `docs/architecture.md` and `docs/decisions/0001-storage-choice.md`:

### Layered Separation:
- **Domain Layer (`src/domain`)**: `ShortLink` entity, Base62 generator, URL sanitization rules.
- **Application Layer (`src/application`)**: `ShortenUrlUseCase`, `RedirectUrlUseCase`.
- **Infrastructure Layer (`src/infrastructure`)**: Key-Value / SQL Database repository adapter.
- **Presentation Layer (`src/presentation`)**: HTTP controller and router.

---

## Step 5: Implementation Plan (`.agents/skills/planning`)

Author `docs/plans/PLAN.md` from `templates/implementation-plan.md`:
- **Milestone 1**: Domain entity and Base62 encoding pure functions + unit tests.
- **Milestone 2**: In-memory repository adapter + contract tests.
- **Milestone 3**: Application use cases + integration tests.
- **Milestone 4**: HTTP routing, URL sanitization, rate limiting + E2E tests.
- **Milestone 5**: Native verification pipeline execution (`format → lint → test → build`).

---

## Step 6: Test-First Implementation (`.agents/skills/implementation` & `.agents/skills/testing`)

1. Author unit tests for URL validation:
   - Valid URL test: `https://example.com` → Valid.
   - Malicious URL test: `javascript:alert(1)` → Rejected.
2. Implement domain logic and verify tests pass.
3. Implement HTTP controller with schema validation and rate limiting.

---

## Step 7: Verification & Security Audit (`.agents/skills/security-review`)

1. Audit trust boundaries: ensure external URLs cannot bypass validation.
2. Run vulnerability scanning and full verification pipeline:
   - Format: Clean
   - Lint: 0 warnings
   - Typecheck: 0 errors
   - Tests: 18 passed, 0 failed
   - Build: Clean release binary
3. Populate `docs/validation-report.md`.

---

## Step 8: Release & Skill Maintenance (`.agents/skills/release-validation`)

1. Verify production build artifacts.
2. Update `CHANGELOG.md` with version `1.0.0`.
3. Synchronize `AGENTS.md` with any project-specific conventions.
4. Record the subsystems you built as project skills (`.agents/templates/project-skill.md`, for example a `rate-limits` skill with `extends: rate-limiting`): files, rules, control coverage, accepted risks. Run `bash .agents/audit/skill-sync.sh lint` and `changed`.
5. Ready for production deployment!
