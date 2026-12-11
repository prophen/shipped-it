# Shipped It

Shipped It builds a 2026 rewind from your public GitHub, Substack, and YouTube history, with explicit collection scope, date coverage, and optional public-metadata imports.

**Live: M3 + M4 deployed and verified.** [Open Shipped It](https://shipped-it.netlify.app), [play the sample](https://shipped-it.netlify.app/r/sample-2026), or [view the verified three-source rewind](https://shipped-it.netlify.app/r/xOBS2g7weidiwQQb). Story screens support buttons, keyboard and swipe, ending in a share card rendered as a 1200×630 PNG. YouTube uses the app-owned key; visitors need none. [Privacy](https://shipped-it.netlify.app/privacy) and [token-protected deletion](https://shipped-it.netlify.app/delete) are live. See [M3 notes](docs/M3.md) and [M4 notes](docs/M4.md).

**Mixtape is live:** label and decorate a tape, choose nine tracks from the full crate, play them back with optional sound, save the tape as a vertical video, and share a link that previews its track list. Notes: [journey, motion, video, sound and personal touches](docs/JOURNEY.md), [site previews](docs/SITE-PREVIEWS.md), [article previews](docs/ARTICLE-PREVIEWS.md).

## Run locally

Use Node 22.12+ (verified here with Node 26.8.2) and npm.

```sh
npm ci
cp .env.example .env
npm run dev:netlify
```

While the server runs, apply the local database migration in another terminal:

```sh
npm run db:migrate
```

Open http://localhost:8888. Enter at least one public profile and generate a rewind. A deletion token is shown once after generation; save it privately. Use `/delete` with your private token to remove the saved rewind. The `/r/:slug` route plays the saved stories; `/api/rewind/:slug` serves public JSON.

The Netlify CLI and Vite plugin are project dependencies. Local Postgres starts automatically, with data in the ignored `.netlify` directory. A hosted site and production deploy are not needed for local database development. This checkout is now linked to the approved `shipped-it` site; configure the server-only SHIPPED_IT_OPENAI_API_KEY for direct OpenAI access. New sites and further production deploys still require Nikema's approval.

TypeScript is pinned to 5.9 because Netlify's dependency-analysis tooling currently fails with the official starter's TypeScript 7 dependency.

## API

`POST /api/generate` accepts JSON with `github`, `substack`, `youtube`, optional `displayName`, and optional `imports` (see below). At least one source is required. The year is fixed to this app's 2026 event; it is not accepted from the request.

```sh
curl http://localhost:8888/api/generate \
  -H 'Content-Type: application/json' \
  --data '{"github":"prophen","substack":"https://nikema.substack.com","youtube":"UCLl84JDMxsQx0yqSBsKE78Q","displayName":"Nikema Prophet"}'
```

The response includes `slug`, a one-time `deleteToken`, and the saved `rewind`. `GET /api/rewind/:slug` returns only public rewind fields. The token and its hash never appear in that read response. New AI-edited records have `status: "ready"` and the actual model identifier; unavailable or invalid model output becomes `status: "fallback"` with `model: null`. Reused responses include `reused: true` and never include a deletion token. Names on reused rewinds remain unchanged. The default model is `gpt-4o-mini`; `gpt-5-nano` is the only allowed optional alternative.

Requests, including all import metadata, are capped at 2 MB. Input URLs are normalized onto known public hosts; redirects are rejected. Each source has a shared 40-second deadline, responses have a 2 MB limit, and transient 502/503/504 responses get at most one retry within the same deadline. Partial results survive source failures. All-source failures return 422 without creating a record.

## Data and coverage

Anyone can enter their own supported public links; no visitor login or private data access is required.

- **GitHub:** paginate all owned public non-fork repositories, then every page of the user's default-branch commits within January 1–collection time (or December 31 after the year ends). A repo is active only if a matching in-period commit was read; latest push date is not treated as a commit date. Repos pushed after 2026 remain eligible for their 2026 history. Private work, organization-owned repositories, forks, and non-default branches remain outside the explicit scope. Up to four repo histories are read concurrently. A higher-rate read-only `GITHUB_TOKEN` is recommended for large histories; hitting rate limits or deadlines produces a partial result.
- **Substack:** paginate the publication's public archive using its cursor until exhausted; keep all in-period public post metadata. This is the website's public archive endpoint, not a documented stable API. Schema changes, repeated/missing cursor metadata, failures, and timeouts fail conservatively; RSS is only a partial fallback. No paid article bodies are read.
- **YouTube:** with server-side `YOUTUBE_API_KEY`, resolve the uploads playlist and follow every page, using `videoPublishedAt` (not the playlist insertion date). Missing video metadata, errors, or unexhausted pages make coverage partial. Without a key, the recent feed remains explicitly partial; import a public metadata archive to include more history. An app-owned key is now configured and verified on the [YouTube preview](https://youtube-history--shipped-it.netlify.app/r/TsWiybOtrXC5miib). It will activate on the main site with the next approved production deploy; existing deployed Functions do not receive the new value until then.

Every collected unique in-period item contributes to the count. Only the displayed/prompted highlights are shortened (up to 20 per source, then a 14,000-character combined fact-sheet budget). `highlightsTruncated` does not mean collection was truncated.

Each source reports `completeness` (`complete`, `partial`, or `imported`), scope, collection method, requested period, observed item date range, and count. “Complete” means every page in the stated public scope was consumed, not all private/org/branch activity. Because 2026 is still in progress, complete results are **year to date**, not a prediction of December 31. Partial or imported results never receive verified annual-total labels.

Operational request budgets keep the function bounded: at most 100 repository pages and 100 commit pages per repo, 500 Substack archive pages, or 200 YouTube upload pages, all subject to the 40-second deadline and 2 MB per-response limit. Reaching a budget **always marks the result partial**. These limits are not used as annual totals.

### Import public metadata

Use the home page's archive file controls. Download [the CSV template](public/archive-template.csv) or [JSON template](public/archive-template.json), replace the example with your own public items, and keep only `title`, ISO `date`, and `url`. Native platform exports often include subscriber information, drafts, or private bodies; those are not accepted. Export your source data, retain only public records, and map those three fields before importing. Substack provides [a publication export](https://support.substack.com/hc/en-us/articles/360037466012-How-do-I-export-my-posts); never upload its subscriber files.

An archive replaces automatic fetching for its matching profile. It is limited to 5,000 records per source and 2 MB across the whole request. The browser rejects extra columns; the server repeats validation, checks allowed public URL hosts/profile ownership where possible, deduplicates identical records, rejects conflicting duplicates, and filters dates to the requested period. YouTube watch URLs do not establish channel ownership, so imports are explicitly **user-supplied, not independently verified**. The file controls require confirmation that the metadata is public and shareable.

API shape:

```json
{
  "substack": "https://example.substack.com",
  "imports": [{
    "source": "substack",
    "publicOnly": true,
    "items": [{ "title": "A public post", "date": "2026-01-15T12:00:00Z", "url": "https://example.substack.com/p/a-public-post" }]
  }]
}
```

Counts cover the whole supplied archive, even when highlights are reduced. Imported metadata is processed into aggregate counts and a compact highlight list; the full uploaded file is not stored. Imports do not confer ownership of an existing rewind or disclose another creator's delete token.

## Architecture

Vite + React + TypeScript UI → Netlify Functions → public source adapters → compact fact sheet → AI editorial selection (or deterministic fallback) → Netlify Database. The model uses the official OpenAI SDK with an explicit app-owned key and the fixed OpenAI API endpoint. Output uses a strict JSON schema and a second server-side grounding check. It chooses headlines/connective lines from phrases derived from the fact sheet; it cannot write arbitrary factual claims. Stats and titles remain server-owned. This intentionally trades unrestricted prose for verifiable factual copy.

Complete source collections are cached for 24 hours; partial collections for five minutes. Ready complete/user-supplied rewinds can be reused for 24 hours; fallback or partial rewinds for five minutes. Old share links remain immutable when a refreshed snapshot is generated. Cache identity includes the collector version and normalized import contents, so the earlier capped recaps cannot satisfy new collection requests. A 60-second database lease prevents concurrent source/model calls for the same fingerprint. Model calls have a five-second deadline, a 1,200-token cap, and no SDK retries. Explicit credentials and a fixed OpenAI endpoint prevent Netlify Gateway environment injection from changing billing.

Generation uses atomic Postgres rolling limits of 3/hour and 8/day per HMAC-hashed client IP from Netlify’s trusted context. The HMAC secret is server-only in Postgres; expired rate-limit rows are pruned on subsequent generation requests. Raw IPs are not stored by the application. A separate Netlify rule limits bursts to 10/minute. Cache hits count toward the generation limit. Public GET requests never call the model. Rate limits fail closed when the trusted IP or database is unavailable. The current UI is a local milestone preview, not the final story player.

See [the migration](netlify/database/migrations/0001_init.sql), [M1 verification](docs/M1.md), [M2 verification](docs/M2.md), [year-coverage correction](docs/YEAR-COVERAGE.md), [YouTube key setup](docs/YOUTUBE-SETUP.md), and [tests](tests/sources.test.ts).

## Environment

| Variable | Purpose |
| --- | --- |
| `GITHUB_TOKEN` | Optional, server-side, read-only public-data token; never use a `VITE_` prefix. |
| `YOUTUBE_API_KEY` | Optional, server-side app key with YouTube Data API v3 enabled; required for automatic full uploads history. Configured for local/preview and the next production deploy; visitors do not need a key. |
| `SHIPPED_IT_OPENAI_API_KEY` | Server-only OpenAI project key; billed directly by OpenAI. Never expose in client variables. |
| `AI_MODEL` | Optional `gpt-4o-mini` (default) or `gpt-5-nano`. |
| `AI_FORCE_FALLBACK` | Server-only diagnostic: `true` skips model calls for new generations. Existing cached rewinds are still reused. |
| `SAMPLE_SLUG` | Reserved for the pinned sample. |

Netlify supplies database connections. Do not hardcode connection strings or provider API keys. `.env` and `.netlify` are ignored. Only variable names are included in `.env.example`.

## Checks

### Storybook, Chromatic, and accessibility

`npm run storybook` opens the component workbench on port 6006. `npm run build-storybook`
creates a static build in `storybook-static/`. Storybook uses the app's bundled fonts and
styles, with an independent Vite config that does not start Netlify. Initial stories cover
cassette sizes/long names, coverage states/expanded details, and the privacy page.

The Accessibility panel runs axe checks automatically. For a repeatable local check, run:

```sh
npx playwright install chromium
npm run test:a11y
```

This starts Storybook and checks every story at mobile and desktop widths; any axe violation
fails the command. GitHub Actions runs these checks and builds Storybook on pushes and fork
pull requests, even before a Chromatic token is configured.

To connect the hosted visual and accessibility review:

1. Create a Chromatic project linked to `prophen/shipped-it` and add its project token as the
   GitHub Actions repository secret `CHROMATIC_PROJECT_TOKEN`.
2. In Chromatic, enable **Manage → Automate → Tests → Accessibility tests**. This hosted
   setting is required in addition to the installed Storybook accessibility addon.
3. Push a commit or manually run the Chromatic workflow to establish the first baseline.

For local uploads, set `CHROMATIC_PROJECT_TOKEN` in your environment or ignored `.env` and run
`npm run chromatic`. Never commit the token. CI leaves visual changes for review in Chromatic;
it does not auto-accept them. Fork PRs without the secret skip uploads. Local accessibility
checks fail on any violation; Chromatic tracks changes against its accessibility baseline.
Automated checks do not replace manual keyboard or screen-reader testing.

See [Chromatic CI setup](https://www.chromatic.com/docs/github-actions/) and
[hosted accessibility setup](https://www.chromatic.com/docs/accessibility/usage/).

### App checks

```sh
npm test
npm run lint
npm run build
npm audit --omit=dev
```

The 39 tests include archive/import validation and pagination beyond the old collection caps, in addition to URL validation, feed parsing, year filtering, caps, narrative grounding and SDK failures, plus isolated real-Postgres tests for concurrency, rolling rate limits, cache expiry, persistence, and token secrecy. The test database is in memory and does not touch `.netlify` or hosted data. M1's live acceptance check used real demo sources and verified the saved JSON matched `GET /api/rewind/:slug` exactly. Dev-tool dependency audit findings are tracked in the milestone note.

## Privacy and release status

The local prototype reads only public sources. It stores source links, display name, fact sheet, and recap so the slug can be read again. It stores only a SHA-256 hash of the deletion token. It does not create accounts or collect email addresses. Recap data is viewable by anyone who can reach its URL. For abuse prevention, the application stores HMAC-hashed IP activity for a rolling 24-hour window; expired rows are pruned on the next generation request. AI requests send only the public fact sheet and allowed editorial phrases directly to OpenAI. The complete privacy disclosure and token-based deletion UI are scheduled for M4.

Production deployments require approval; target at most four, ceiling ten (raised on December 10 with approval to switch to direct OpenAI). No production deploys after December 14, 2026 at 11:59 PM PT until December 18. Nine production deploys preceded the approved direct OpenAI switch: M2 activation, the year-coverage correction, M3/M4, Mixtape, the hosting-badge fix, the December 9 release (motion, video, sound, track share images, designs and liner notes), and three on December 10 (home page preview, new icon and tape name fixes; the home page title and tape; then the phone tape preview and zoom fixes). The tenth deployment switches recap generation to direct OpenAI. Fallback and year-coverage verification also have separate nonproduction previews. See the M2 checkpoint for deployment IDs and credit-check status.

## Models used

- **Coding:** GPT-6 Astra (OpenAI), through Codex, and Claude Opus 5.5 (Anthropic), through Claude Code, both in T3 Code. Commits that credit Claude list it as a co-author; Codex work has no such line.
- **Inside the app:** `gpt-4o-mini`, called directly through OpenAI, picks recap headlines and connecting lines from phrases built from the collected facts. Counts and titles never come from the model, and fallback recaps use no model at all.

MIT © 2026 Nikema Prophet.

## Preview deploys

```sh
npx netlify deploy --alias my-branch --context branch-deploy
E2E_BASE_URL=https://my-branch--shipped-it.netlify.app npx playwright test e2e/live-previews.spec.ts
```

Keep `--context branch-deploy`. Without it Netlify publishes the site but does not create the preview's database branch, so artwork previews and new rewinds return 503 while the bundled sample still looks fine.

## Story and sharing checks

`npm test` runs 62 server/data/rendering checks. `npm run build` and `npm run lint` validate the app. With Netlify Dev running, `npx playwright test` checks the sample, mobile swipe/layout, keyboard focus, clipboard, missing sources, and ownership-token isolation. To test a preview, set `E2E_BASE_URL` to its URL.

The pinned sample uses real public metadata and needs no database query, source fetch, or AI call. The React share card and server PNG use the same component, fonts, facts and scope labels. Satori produces SVG and Resvg WebAssembly renders PNG without platform-specific binaries. Story HTML includes escaped social metadata before JavaScript runs.

A link with chosen tracks (`?pick=…`) previews as that tape: its track list, with the year's totals on one line. A bare link keeps the totals card. The server's fonts cover Latin text, so emoji are dropped from track titles there, and a title it cannot draw becomes “A GitHub repo” or similar.

## Delete a rewind

`/delete` asks for the one-time token and an explicit irreversible-deletion acknowledgment. `POST /api/delete` accepts only `{ "token": "<43-character private token>" }` in JSON, with a 4 KB cap and a platform burst limit of 20 requests/minute per IP/domain. Tokens stay out of URLs and browser storage. The database compares SHA-256 hashes, atomically removes the matching snapshot, and clears its source cache. A wrong or already-used token returns 403; malformed or missing tokens return 400. Saved rewinds have no automatic expiration. Public source material and third-party copies are unaffected.

To repeat the destructive acceptance check, use only the isolated `m4` preview with cleared test rate limits, then set `RUN_DELETION_ACCEPTANCE=1 E2E_BASE_URL=https://m4--shipped-it.netlify.app` when running the `isolated preview` Playwright test. It creates and deletes its own disposable fixture; never run this against production.
