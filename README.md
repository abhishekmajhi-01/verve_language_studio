# Verve Language Studio

Verve Language Studio is a full-stack Japanese language learning studio built with **React, Vite, Tailwind CSS, Express.js, SQLite (`better-sqlite3`), JWT + bcrypt authentication, and Google Gemini AI (`@google/genai`)**.

---

## Core Features

- **Advanced Authentication & Role-Based Authorization**: Email/password (`bcryptjs`), Google & GitHub OAuth 2.0 (PKCE `S256` + SQLite-backed single-use CSRF state nonce, disabled honestly when credentials are missing), WebAuthn Passkeys (`@simplewebauthn/server`), Guest login with in-place account upgrade preserving XP and progress, email verification and password reset (via SMTP; single-use SHA-256 hashed tokens), persistent revocable session management (`auth_sessions` + JWT `sid` claim), secure account linking with anti-lockout guards, and one-time server-side administrator initialization (`npm run bootstrap-admin`).
- **Personalized Learner Dashboard**: Total XP & level progression, daily learning streak tracker, daily XP goal progress bar, quick resume into the next incomplete lesson, recent quiz history, and unlocked/locked achievements.
- **Comprehensive Japanese Curriculum (Phases 1–6)**: Six independent tracks (`Writing System Foundations` + `JLPT N5`, `N4`, `N3`, `N2`, `N1`) totaling **415 structured lessons**, complete Hiragana (104) & Katakana (118) charts with 6 phonetic rules, all **2,136 Joyo Kanji** (EDRDG KANJIDIC2 + KanjiVG stroke SVGs + JMdict example words), **10,057 unique Japanese vocabulary cards** (57 curated starter entries with full sentences + 10,000 deduplicated JMdict entries), **60 grammar patterns**, **7 structured reference guides** (conjugations, particles, numbers/counters/dates, keigo vs. casual, pitch accent contours & minimal pairs), **7 chapter-wise quizzes**, and **5 original JLPT N5–N1 practice exams**.
- **Vocabulary Flashcards, Joyo Kanji & SM-2 Spaced Repetition**: Interactive 3D-flip flashcards and Joyo Kanji dictionary with server-side pagination, search, JLPT filters, Due Now queue, and adaptive **SM-2 scheduling** (`again`, `hard`, `good`, `easy`), paired with Gemini neural Japanese TTS (`gemini-3.8-flash-lite-tts`) at normal and slow articulation speeds.
- **Grammar Lab, Reference Guides & AI Composition Feedback**: Interactive particle/conjugation drills, searchable 60-pattern grammar library with conjugation/particle/counter/keigo/pitch-accent reference tables, plus a structured Gemini grammar analyzer (`gemini-4-hydrogen`).
- **Practice Quizzes & JLPT N5–N1 Mock Exams**: Chapter-wise quizzes and 5 original JLPT practice tests with reading passages, listening audio prompts, server-side grading, section-by-section score breakdowns, and attempt history.
- **Sensei Haru — AI Japanese Tutor**: Multi-turn persistent conversation studio with Kyoto Café, Tokyo Commute, Business Keigo, and Free Conversation scenarios, inline readings, English glosses, grammar coaching notes, and audio playback.
- **Admin Course Management Console**: Role-guarded CRUD console for publishing and managing courses, lessons, vocabulary cards, and viewing learner analytics.
- **Light & Dark Editorial Themes**: Warm Editorial Studio design system (`Fraunces`, `Plus Jakarta Sans`, `Noto Sans JP`, `IBM Plex Mono`) across desktop (`1440px`) and mobile (`390px`) viewports.

---

## Database Schema & Versioned Migrations (SQLite · WAL Mode · Foreign Keys Enforced)

The database initializes via versioned, idempotent migrations in `server/migrations.ts` (`schema_migrations` table) and seeds non-destructively via `server/seed.ts` + `server/seed_phase1.ts` so existing user accounts and progress are preserved:

- `schema_migrations` — Applied migration versions and timestamps
- `data_attributions` — Source licenses and imported record counts (`kanjivg-kana`, `kanjivg_kanji`, `kanjidic2`, `jmdict_10k`)
- `kana_characters` — 222 unique Hiragana & Katakana entries with KanjiVG stroke paths (`d` arrays and stroke number coordinates)
- `kana_practice_logs` — Per-user kana practice timestamps and counters
- `kanji_characters`, `kanji_reviews` — All 2,136 Joyo Kanji (KANJIDIC2 + KanjiVG stroke SVGs + JMdict example words) and per-user SM-2 review state
- `grammar_patterns`, `reference_entries` — 60 JLPT grammar patterns and 7 structured reference labs (conjugation, particles, counters/dates, keigo/casual, pitch accent)
- `practice_tests`, `practice_test_questions`, `practice_test_attempts` — 5 original JLPT N5–N1 mock exams (32 questions total) and persisted graded attempts
- `phonetic_rules` — Structured voicing, yōon, sokuon, chōonpu, and pitch-accent rules
- `users` — Learner & admin identities, bcrypt password hashes, preferences, XP, and streaks
- `languages` — Active languages (seeded with Japanese `ja`, extensible via Admin API)
- `courses` — 6 independent Japanese tracks (`track_type`, `jlpt_level`) linked to `languages`
- `lessons` — Structured dialogues, cultural notes, grammar notes, duration, and XP reward
- `vocabulary` — Lesson vocabulary items with readings, romaji, meanings, examples, and deduplication key (`vocab_key`)
- `grammar_exercises` — Lesson-linked interactive grammar drills
- `quizzes`, `quiz_questions`, `quiz_attempts` — Assessments and persisted learner attempts
- `user_progress` — Per-user lesson completion status
- `flashcard_reviews` — Per-user spaced mastery state and SM-2 scheduling columns
- `achievements`, `user_achievements` — Achievement catalog and learner unlock timestamps
- `tutor_sessions`, `tutor_messages` — Multi-turn AI tutor history per learner
- `system_settings` — Admin bootstrap state
- `oauth_accounts`, `oauth_pending_states` — Linked external OAuth identities and single-use PKCE/CSRF state rows
- `auth_sessions` — Persistent revocable login sessions (paired with JWT `sid` claim)
- `auth_tokens` — Single-use SHA-256 hashed email verification & password reset tokens
- `passkey_credentials`, `webauthn_challenges` — WebAuthn FIDO2 public keys and short-lived ceremony challenges

---

## REST API Reference

### Authentication
- `GET /api/health` — Service health check
- `POST /api/auth/register` — Register a new learner account (`role` is always `'learner'`)
- `POST /api/auth/login` — Authenticate learners and administrators with email & password
- `POST /api/auth/logout` — Clear session cookie
- `GET /api/auth/session` — Restore active session cleanly without throwing 401 when unauthenticated
- `GET /api/auth/me` — Fetch current authenticated profile and level info (requires auth)
- `GET /api/auth/providers` — Live status of OAuth providers, email delivery, passkeys, and guest login
- `GET /api/auth/oauth/:provider/url` & `POST /api/auth/oauth/:provider/link-url` — Start PKCE OAuth login or account linking (`google`, `github`)
- `GET /auth/callback` (and `/auth/callback/:provider`) — Unified OAuth callback completing token exchange and `postMessage` popup handoff
- `GET /api/auth/linked-accounts` & `DELETE /api/auth/linked-accounts/:provider` — Manage linked external providers (with anti-lockout check)
- `POST /api/auth/guest` & `POST /api/auth/guest/upgrade` — Guest trial session and in-place upgrade preserving progress
- `POST /api/auth/resend-verification`, `POST /api/auth/verify-email`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password` — Email verification and password recovery
- `GET /api/auth/passkeys`, `DELETE /api/auth/passkeys/:id`, `POST /api/auth/passkey/register-options`, `POST /api/auth/passkey/register-verify`, `POST /api/auth/passkey/login-options`, `POST /api/auth/passkey/login-verify` — WebAuthn passkeys
- `GET /api/auth/sessions`, `DELETE /api/auth/sessions/:sessionId`, `POST /api/auth/sessions/revoke-others` — Active session management and revocation

### Learning & Progress (Authenticated)
- `GET /api/dashboard` — Personalized dashboard payload
- `GET /api/courses` — List published courses (`?level=&search=`)
- `GET /api/courses/:id` — Course detail, lessons with progress, and quizzes
- `GET /api/lessons/:id` — Full lesson dialogue, grammar notes, vocab, and drills
- `POST /api/lessons/:id/complete` — Record lesson completion and award XP/streak/achievements
- `GET /api/writing/kana` — Hiragana & Katakana charts with KanjiVG stroke data and user practice counts (`?script=&category=`)
- `POST /api/writing/kana/:id/practice` — Record kana practice (+5 XP on first practice)
- `GET /api/writing/rules` — Phonetic & pronunciation rules
- `GET /api/curriculum/stats` — Live database record counts and dataset attributions
- `GET /api/flashcards` — Paginated vocabulary deck (`?jlpt=&level=&mastery=&dueOnly=&search=&limit=&offset=`) with server summary metrics
- `POST /api/flashcards/:vocabId/review` — Save SM-2 (`again|hard|good|easy`) or legacy mastery rating
- `GET /api/kanji` & `GET /api/kanji/:id` — Paginated 2,136 Joyo Kanji dictionary and detail with KanjiVG stroke SVGs and JMdict example words
- `POST /api/kanji/:id/review` — Record Joyo Kanji SM-2 spaced repetition review
- `GET /api/grammar/exercises` & `POST /api/grammar/exercises/:id/check` — Guided grammar drills and verification
- `GET /api/grammar/patterns` — Searchable 60-pattern JLPT grammar catalog (`?level=&category=&search=`)
- `GET /api/reference` — Structured reference guides (`?category=conjugation|particle|numbers_counters|keigo_casual|pitch_accent`)
- `GET /api/quizzes`, `GET /api/quizzes/:id`, `POST /api/quizzes/:id/submit` — Chapter quizzes and server-side grading
- `GET /api/practice-tests`, `GET /api/practice-tests/:id`, `POST /api/practice-tests/:id/submit` — JLPT N5–N1 mock exams with per-section score breakdowns
- `PATCH /api/profile` & `POST /api/profile/password` — Update study preferences and password

### Data Attribution
- **Kana & Kanji Stroke Order Data**: [KanjiVG](https://github.com/KanjiVG/kanjivg) by Ulrich Apel, licensed under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
- **Kanji Dictionary Data (2,136 Joyo Kanji)**: [KANJIDIC2](https://www.edrdg.org/wiki/index.php/KANJIDIC_Project) by EDRDG (Electronic Dictionary Research and Development Group), licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- **Japanese Vocabulary Data (10,000 Entries)**: [JMdict](https://www.edrdg.org/wiki/index.php/JMdict-EDICT_Dictionary_Project) by EDRDG, licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). JLPT level buckets for JMdict entries are frequency-derived approximations; sentence examples are populated on the 57 curated starter cards.


### Gemini AI Proxy (Authenticated, Server-Side Only)
- `GET /api/tutor/sessions`, `POST /api/tutor/sessions`, `GET /api/tutor/sessions/:id`, `DELETE /api/tutor/sessions/:id`
- `POST /api/ai/tutor` — Multi-turn Japanese tutor response (`gemini-4-hydrogen`)
- `POST /api/ai/grammar` — Structured JSON Japanese grammar evaluation (`gemini-4-hydrogen`)
- `POST /api/ai/tts` — Neural Japanese WAV speech synthesis (`gemini-3.8-flash-lite-tts` on `v1beta`)

### Admin Course Management (`role === 'admin'`)
- `GET /api/admin/overview`
- `POST /api/admin/languages`
- `POST /api/admin/courses`, `DELETE /api/admin/courses/:id`
- `POST /api/admin/lessons`, `DELETE /api/admin/lessons/:id`
- `POST /api/admin/vocabulary`
- `POST /api/admin/quizzes`

---

## Local Development, Seeding & Testing

1. Configure environment variables based on `.env.example` (`GEMINI_API_KEY`, `JWT_SECRET`, optional `DATABASE_PATH`, `ADMIN_BOOTSTRAP_PASSCODE` for one-time server-side admin setup, optional OAuth credentials `GOOGLE_CLIENT_ID/SECRET`, `GITHUB_CLIENT_ID/SECRET`, and `VERVE_SMTP_APP_PASSWORD` — the Gmail App Password for the enforced official sender `Verve Language Studio <vervelanguagestudio.official@gmail.com>` over `smtp.gmail.com:465` TLS). Set each OAuth provider's redirect URI to `<APP_URL>/auth/callback`.
2. Seed the SQLite database manually if desired (also runs automatically on server startup):
   ```bash
   npm run seed
   ```
3. Perform one-time initial administrator setup from the server shell (requires `ADMIN_BOOTSTRAP_PASSCODE` and permanently disables bootstrap after success; administrators then sign in through the standard login page):
   ```bash
   npm run bootstrap-admin
   ```
   For non-interactive server provisioning, provide `ADMIN_SETUP_EMAIL`, `ADMIN_SETUP_NAME`, `ADMIN_SETUP_PASSCODE`, and `ADMIN_SETUP_PASSWORD` via environment variables.
4. Run unit tests (pure domain logic) and API integration tests (Vitest + Supertest):
   ```bash
   npx --yes tsx --test src/domain/learning.test.ts
   npm test
   ```
4. Type-check and build for production:
   ```bash
   npm run lint
   npm run build
   ```
5. Start the production server:
   ```bash
   NODE_ENV=production npm start
   ```
