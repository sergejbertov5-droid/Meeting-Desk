# Meeting Desk
Browser-based meeting notes and action-item extraction, with a deterministic local mode that works without an AI service.

Paste a meeting transcript or import a UTF-8 TXT, MD, SRT or VTT file. The app extracts a short summary and tasks, identifies explicit owners and deadlines, and links each task to a verbatim source quote. Review or edit the results, export CSV or Markdown, or print to PDF.

## Quick start (local, no API key)
Requires Node.js 22+ for tests and a modern browser for the UI. No runtime npm dependencies are needed.

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory public
```

Open http://127.0.0.1:8080, paste text, and select **Локально, без ИИ**. The app is Russian-language; the limited extraction rules support explicit commitments in Russian and English. The sample below is synthetic:

```
QA: Мария подготовит отчёт до вторника.
Иван отправит договор до пятницы.
Решение: согласовали план запуска.
```

Expected: two tasks, with explicit deadlines and source quotes. Missing owners/deadlines remain blank. Local processing does not send the transcript to an API. The optional AI button requires a configured server endpoint; running only the static server uses the local mode.

## Design and features

- Source-grounded task table; original quotes remain intact after manual edits. Manual additions are marked separately.
- Import TXT, MD, SRT and VTT (file size up to 2 MB; transcript up to 30,000 characters). Subtitle timestamps stay in the text.
- Light/dark/system theme; responsive layout.
- CSV with formula neutralization, Markdown with sources, and printer-friendly protocol.
- The parser uses locale-aware sentence segmentation when available and a conservative fallback on older browsers. It recognizes explicit action patterns, supported metadata and speaker labels, multiple commitments, and literal deadlines such as “не позднее пятницы”.
- Detects many uncertainty, question, and negation patterns. It is not a semantic understanding system. It may miss implicit commitments, multilingual or unusual names, complex grammar, and ambiguous references. It does not infer a deadline from the general date of a release.

## Optional AI integration

The source includes a Vercel-compatible server adapter in `api/` and provider logic in `lib/`. To use it, configure the deployment environment using the names in `.env.example`. Never commit local environment files or credentials. AI processing explicitly sends the transcript to the provider when the user requests it. No provider credentials are included.

The source's server policy pins a single provider/model, limits input/output, restricts origins, requires a valid access window and credential, and has bounded per-instance rates and concurrency. The optional integration is disabled when required configuration is absent or invalid. Public access must be enabled deliberately; before deploying, review provider terms, privacy, quotas, and configure appropriate abuse protection. Instance-local limits are not distributed quotas.

The web app falls back to local drafting on network failures and temporary unavailable/limit responses (402/429/5xx), without issuing a second provider call; 401/403 remain explicit failures. Local mode has no paid API usage. **Do not assume the provider is free or available indefinitely.** The server code's configured expiry is a built-in safety cutoff, not a promise of service availability.

## Tests

```sh
npm test
```

The tests cover parser rules, source provenance, exports, import handling and server safeguards using synthetic data and mocked providers. There are 60 fixed synthetic corpus cases plus targeted regression cases; exact scores on this development corpus are not a benchmark of accuracy on real meetings. The dependency-free entry-point test loads the same scripts referenced by the HTML and exercises their local/mocked-API button handlers through an emulated DOM. It does not replace real browser tests.

Optional browser smoke tests use Playwright installed in a separate test environment. They serve the copied public assets on loopback and simulate the API responses; no real provider requests are made.

```sh
npm install --no-save playwright
npx playwright install chromium
npm run test:ui
```

Set `MEETING_CHROMIUM_PATH` to an existing compatible Chromium executable when one is already installed. No keys are required for these tests.

## Privacy and limitations

Local processing, editing, import, and export run in the current browser tab. The app stores only the selected theme in localStorage. Save/export the protocol before refreshing. There is no audio transcription, account sync or external storage in this version. Use non-confidential text unless all applicable privacy requirements and AI provider policies have been reviewed.

## Project structure

- `public/` — UI, local parser and protocol tools.
- `api/` — Vercel-compatible HTTP adapters.
- `lib/` — request and response validation, rate and access limits.
- `tests/` — synthetic test vectors and automated checks.

The bundled Golos Text font is licensed under the SIL Open Font License 1.1; see [public/assets/OFL.txt](public/assets/OFL.txt). Application-source licensing has not been specified by the owner; public availability alone does not grant an additional software license.
