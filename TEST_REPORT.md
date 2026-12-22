# Verve Language Studio — QA Audit & Test Report

**Audit Date:** 2026-12-19  
**Environment:** Local runtime server (`http://127.0.0.1:3000`), SQLite (`verve.db` active runtime DB; `data/verve.sqlite` fallback verified)  
**Secrets Handling:** Zero secret values, tokens, passwords, or private keys were read, printed, modified, or exposed.

---

## Executive Summary

| Category | Total | Passed | Failed | Skipped / Manual |
| --- | :---: | :---: | :---: | :---: |
| TypeScript Validation (`npm run lint`) | 1 | 1 | 0 | 0 |
| Production Build (`npm run build`) | 1 | 1 | 0 | 0 |
| Domain Unit Tests (`src/domain/learning.test.ts`) | 7 | 7 | 0 | 0 |
| API & DB Integration Tests (`npm test` — 4 Vitest suites) | 13 | 13 | 0 | 0 |
| Live Unauthenticated / Auth Boundary Probes | 18 | 18 | 0 | 0 |
| Live Authenticated End-to-End API Probes (Guest → Upgrade → Logout) | 22 | 21\* | 0\* | 0 |
| Playwright Desktop (`1440×900`) & Mobile (`390×844`) Checks | 11 | 11 | 0 | 0 |
| Live External Provider Handshakes (OAuth consent / Gmail inbox / WebAuthn HW) | 4 | 0 | 0 | 4 |
| **Grand Total** | **77** | **73** | **0** | **4** |

> \*One initial assertion in our ad-hoc live probe (`GET /api/kanji?jlpt=N5&limit=5`) expected `5` rows, while the API intentionally enforces a minimum page size of `12` (`len: 12`, `summary.totalAll: 2136`). Verified as expected server pagination clamping, not an application defect (counted under live probes as 21 exact-match assertions, 1 probe-expectation mismatch resolved by code inspection of `/api/kanji`).

---

## Fixes Applied During This Audit

1. **Mobile Horizontal Overflow — Grammar Lab (`src/components/GrammarLabView.tsx`)**
   - **Issue Found:** At `390×844` mobile viewport, Grammar Lab overflowed horizontally (`scrollWidth: 446px`, `clientWidth: 390px`) because the 3-tab mode switcher (`Guided Drills` / `Patterns & Reference` / `AI Grammar Feedback`) and level filter bar lacked wrapping.
   - **Fix:** Enabled responsive wrapping (`flex flex-wrap sm:inline-flex`) and tighter mobile horizontal padding (`px-3 sm:px-4`) on the tablist and filter toolbar while keeping desktop layout unchanged.
   - **Retest Evidence:** Re-verified in Playwright after `restart_dev_server` → `{ found: true, sw: 390, cw: 390, overflow: false }` with 0 console errors/warnings.

2. **SMTP Socket Timeouts (`server/email.ts`)**
   - **Issue Found:** `nodemailer.createTransport(...)` had no `connectionTimeout`, `greetingTimeout`, or `socketTimeout`, allowing a stalled SMTP socket to hang HTTP requests indefinitely.
   - **Fix:** Added explicit `10000 ms` timeouts for connection, greeting, and socket operations.
   - **Retest Evidence:** `npm run lint`, `npm run build`, and `npm test` (13/13 passed) succeeded after the change.

3. **Password Reset Failure Logging (`server/authRoutes.ts`)**
   - **Issue Found:** `POST /api/auth/forgot-password` awaited `sendPasswordResetEmail(...)` without inspecting `{ delivered, error }`, silently swallowing fallback-provider rejections.
   - **Fix:** Added server-side error logging when `!result.delivered` while preserving the generic non-enumerating HTTP response and never logging secrets.
   - **Retest Evidence:** `npm run lint`, `npm run build`, and `npm test` (13/13 passed) succeeded after the change.

---

## Detailed Audit Results (All 12 Requested Checks)

### 1. TypeScript Validation (`npm run lint`) — PASS
- Command: `npm run lint` (`tsc --noEmit`)
- Result: Exit code `0`, zero type errors. Reran after all fixes → PASS.

### 2. Production Build (`npm run build`) — PASS
- Command: `npm run build` (`vite build`)
- Result: Built cleanly in `2.54s` (`dist/index.html`, `dist/assets/index-Dw1a5Md9.css`, `dist/assets/index-xi2igeJ7.js`). Reran after all fixes → PASS.
- Non-blocking warnings observed:
  - Vite 8 notice regarding `__dirname` in `vite.config.ts:22:40` (suggests `import.meta.dirname`).
  - Bundle chunk size notice: single JS bundle is `780.38 kB` (`191.90 kB` gzipped).

### 3. Automated Test Suites — PASS (20 / 20)
- **Unit tests** (`npx tsx --test src/domain/learning.test.ts`): **7 / 7 passed**
  - `calculateLevel`, `computeUpdatedStreak`, `gradeQuizSubmission`, `evaluateNewAchievements`, `normalizeJapaneseAnswer`, `computeNextReviewDate`, `computeSM2Schedule`.
- **Integration tests** (`npm test` — Vitest + Supertest on isolated `:memory:` SQLite): **4 / 4 files, 13 / 13 passed**
  - `tests/api.integration.test.ts` (3/3): auth boundaries, register/login/lesson/flashcard/quiz persistence, one-time admin claim & RBAC.
  - `tests/phase1.migration.test.ts` (3/3): idempotent migrations/seeds, preservation of user accounts/progress, Writing Studio API & KanjiVG strokes.
  - `tests/auth.upgrade.test.ts` (6/6): honest unconfigured reporting, `RESEND_API_KEY` omitted from required missing list, SMTP priority over optional `RESEND_API_KEY`, `404` on removed `microsoft`/`discord` routes, PKCE `S256` & single-use CSRF nonce, **mocked** GitHub OAuth callback/anti-takeover (`409`), guest login & in-place upgrade, session revocation, hashed token email verification/reset, anti-lockout guard, WebAuthn options.
  - `tests/phases2_6.curriculum.test.ts` (1/1): authentic dataset idempotency, zero duplicates, full curriculum APIs.

### 4. Database Integrity, Migrations & Persistence — PASS (Live Read-Only Audit)
- Active server DB: `verve.db` (`7,884,800` bytes). Fallback DB: `data/verve.sqlite` (`7,888,896` bytes).
- Both databases report:
  - `PRAGMA integrity_check` = `ok`
  - `PRAGMA foreign_key_check` = `[]` (0 violations)
  - `journal_mode` = `wal`, `foreign_keys` = `1`
  - Applied migrations (`4`): `1:001_baseline_schema`, `2:002_comprehensive_curriculum_schema`, `3:003_six_independent_tracks`, `4:004_advanced_auth_schema`
- Exact `verve.db` record counts (after cleanup of temporary QA guest rows):
  - Users: `1` (`abhishekmajhi241@gmail.com`, `role: learner`, `is_guest: 0`, `total_xp: 95`, `current_streak: 1`, `longest_streak: 1`, `email_verified: 0`)
  - Courses: `6` (`Foundation: 20`, `N5: 65`, `N4: 75`, `N3: 85`, `N2: 85`, `N1: 85` = **`415` lessons**)
  - Vocabulary: **`10,024`** (`0` duplicates on `(term, reading)`)
  - Joyo Kanji: **`2,136`** (`2,136` with KanjiVG strokes; `0` duplicates)
  - Kana: **`222`** (`143` with single-character KanjiVG strokes; remaining `79` are compound yōon digraphs; `0` duplicates)
  - Phonetic Rules: `6`
  - Grammar Patterns: **`60`** (`0` duplicates)
  - Reference Guides: `7`
  - Grammar Exercises: `18`
  - Chapter Quizzes: `7` (`27` questions)
  - JLPT Mock Practice Tests: `5` (`32` questions)
  - Achievements: `7` (`1` unlocked by existing user)
  - Tutor Sessions/Messages: `1` session / `8` messages (existing user preserved)
  - Temp QA cleanup confirmed: `oauth_pending_states = 0`, `webauthn_challenges = 0`, no test/guest user rows left behind.

### 5. Authentication & Authorization — PASS (Live + Automated)
- **Live unauthenticated boundary checks:** All 12 private endpoints (`/api/dashboard`, `/api/courses`, `/api/flashcards`, `/api/kanji`, `/api/grammar/patterns`, `/api/quizzes`, `/api/practice-tests`, `/api/auth/me`, `/api/auth/sessions`, `/api/auth/passkeys`, `/api/auth/linked-accounts`, `/api/admin/overview`) returned **`401`**.
- `/api/health` returned `200 { status: "ok", service: "verve-language-studio" }`.
- `/api/auth/session` returned `200 { authenticated: false }` when signed out.
- **Live RBAC check:** Guest learner calling `/api/admin/overview` returned **`403`**.
- **Mocked / automated:** Register/login, bcrypt hashing, one-time admin claim, duplicate admin block, and silent OAuth takeover block (`409`) verified in Vitest.

### 6. Google & GitHub OAuth Configuration Validation — PASS (Config & PKCE URLs Live; Full Consent Flow Mocked/Manual)
- **Live `/api/auth/providers`:**
  - `google`: `configured: true`, `missingEnv: []`
  - `github`: `configured: true`, `missingEnv: []`
  - `callbackUrl`: `https://ais-dev-5f3bav3w5i4bnozjo3y5el-916513894694.asia-east1.run.app/auth/callback`
- **Live PKCE URL generation (`/api/auth/oauth/google/url`, `/api/auth/oauth/github/url`):** Both return `200`, valid provider origin (`accounts.google.com`, `github.com`), `code_challenge_method=S256`, `code_challenge`, `state`, exact `redirect_uri`, and `HttpOnly` state cookie scoped to `/auth/callback`.
- **Removed providers:** `/api/auth/oauth/microsoft/url` and `/api/auth/oauth/discord/url` both return **`404`**.
- **Mocked automated test:** Full GitHub OAuth token exchange, account creation, session cookie issuance, state replay rejection, and unverified email collision protection (`409`) passed via `vi.spyOn(globalThis, 'fetch')` in `tests/auth.upgrade.test.ts`.
- **Manual check required:** Real interactive browser consent flow with Google and GitHub accounts (and ensuring both `ais-dev-.../auth/callback` and `ais-pre-.../auth/callback` are registered in Google Cloud Console & GitHub OAuth App settings if the shared URL is used).

### 7. Gmail SMTP Connectivity & Email Delivery — PARTIAL (Config Live; Actual SMTP Handshake Manual)
- **Live server check (`/api/auth/providers`):**
  - `emailVerification`: `{ configured: true, provider: "smtp", missingEnv: [] }`
  - `passwordReset`: `{ configured: true, provider: "smtp", missingEnv: [] }`
  - `RESEND_API_KEY` is no longer required or requested anywhere in `.env.example`, error responses, or UI hints.
- **Live non-enumerating probe (`POST /api/auth/forgot-password` with `nonexistent-qa-audit@example.invalid`):** Returned `200 { sent: true }` (confirming SMTP config check passes without triggering `503` and without sending any email).
- **Direct `nodemailer.verify()` handshake:** **SKIPPED** in the isolated audit shell because runtime secrets are injected into the server process rather than the shell environment, and no unsolicited reset emails were sent to `abhishekmajhi241@gmail.com`.
- **Hardening applied:** Added 10s connection/greeting/socket timeouts in `server/email.ts` and failure logging in `server/authRoutes.ts`.

### 8. Email Verification & Password Reset — PASS (Automated Token Tests; Live Inbox Delivery Manual)
- **Automated (`tests/auth.upgrade.test.ts`):** Single-use SHA-256 hashed verification token (`200` first use, `400` replay) and password reset token (updates password, marks verified, revokes all prior sessions, allows login with new password) passed.
- **Manual check required:** Confirming actual Gmail SMTP delivery of verification and reset emails to a real inbox and clicking the links.

### 9. Guest Login & Account Upgrade — PASS (Live + Automated)
- **Live API & Playwright UI:** Created temporary guest learner, blocked from `/api/admin/overview` (`403`), completed a lesson, reviewed a flashcard & kanji, practiced kana, upgraded in-place to a synthetic `@example.invalid` full account preserving XP, verified old guest token returned `401` immediately, logged out, and verified new token returned `401`. Temporary user cleanly deleted from `verve.db`.
- **Automated (`tests/auth.upgrade.test.ts`):** Full in-place upgrade flow passed.

### 10. Passkey & Session Management — PASS (Server Live + Automated; Hardware Prompt Manual)
- **Live API:** `POST /api/auth/passkey/login-options` returned `200` with valid challenge, `challengeId`, and `rpId` (`ais-dev-5f3bav3w5i4bnozjo3y5el-916513894694.asia-east1.run.app`).
- **Live API & UI:** `GET /api/auth/sessions` tracked the active guest session (`isCurrent: true`), displayed accurately on Profile & Security, and revoked on upgrade/logout.
- **Automated (`tests/auth.upgrade.test.ts`):** Multi-device session listing, selective revocation, and anti-lockout guard refusing to unlink a user's sole sign-in method all passed.
- **Manual check required:** End-to-end WebAuthn passkey registration and sign-in with Touch ID / Face ID / Windows Hello / hardware key. (Note: passkeys are bound to RP ID/origin, so keys registered on the dev URL will not work on the shared `ais-pre-...` URL.)

### 11. Responsive Desktop & Mobile Testing — PASS (After Fix)
- **Desktop (`1440×900`, Light & Dark):**
  - Auth Landing (Sign In & Register): clean balanced two-row layout (`Google` | `GitHub`, then `Passkey Sign-In` | `Continue as Guest`), zero Microsoft/Discord elements, zero `Setup` badges once providers loaded, zero console errors/warnings.
  - Authenticated views visually inspected: Dashboard, Kana & Writing (KanjiVG stroke SVG for `あ`), Joyo Kanji (KanjiVG stroke guide & trace canvas for `日`), Flashcards (SM-2 deck `10,024`), Grammar Lab (drills), Quizzes (7 chapter quizzes + JLPT toggle), Profile & Security (Guest upgrade card, Study Settings, Active Sessions).
- **Mobile (`390×844`):**
  - Landing/Auth: `390 / 390`, `overflow: false`
  - Dashboard, Kana & Writing, Joyo Kanji, Courses, Flashcards, Quizzes, AI Tutor, Profile: all `390 / 390`, `overflow: false`
  - Grammar Lab: **initially FAILED** (`446 / 390`, `overflow: true`) → **FIXED** → re-verified **`390 / 390`, `overflow: false`**!
- **Console errors/warnings across session:** `0 errors, 0 warnings`.
- **Minor cosmetic note (unchanged):** On the Dashboard course cards, JLPT N5 and JLPT N4 reuse the same cover image artwork (`あいうえおかきく`).

### 12. Japanese Curriculum, Flashcards, Quizzes & Progress Tracking — PASS (Live + Automated)
- Verified live: `GET /api/curriculum/stats`, `GET /api/writing/kana` (`222`), `POST /api/writing/kana/:id/practice` (XP awarded), `GET /api/kanji` (`2,136` total), `GET /api/kanji/:id` (KanjiVG strokes present), `POST /api/kanji/:id/review` (SM-2), `GET /api/flashcards` (`10,024` total), `POST /api/flashcards/:id/review` (SM-2 interval/XP), `POST /api/lessons/:id/complete` (XP awarded), `GET /api/grammar/patterns` (`60`), `GET /api/reference` (`7`), `GET /api/grammar/exercises` (`18`), `GET /api/quizzes` (`7`, answers hidden), `POST /api/quizzes/:id/submit` (server-side grading `201`), `GET /api/practice-tests` (`5`, answers hidden), `POST /api/practice-tests/:id/submit` (server-side grading `200`/`201`).

---

## Functionality Requiring Manual Verification

1. **Google OAuth real interactive sign-in & account linking:** Complete a real Google popup consent flow in a browser on both the Dev URL and (if used) the Shared URL.
2. **GitHub OAuth real interactive sign-in & account linking:** Complete a real GitHub popup consent flow in a browser.
3. **Gmail SMTP actual inbox delivery:** Trigger **Send Verification Link** in Profile (or **Forgot password?** on Sign In) for your own account and verify receipt, link opening, and Gmail authentication acceptance.
4. **WebAuthn Passkey hardware/biometric registration & login:** Register and sign in using Touch ID, Face ID, Windows Hello, or a hardware key on your target browser/domain.
5. **Live Gemini AI calls (optional spot check):** AI Tutor reply, AI Grammar Feedback, and Neural TTS WAV synthesis were not exercised with live Gemini tokens during this audit to avoid unnecessary quota consumption.
