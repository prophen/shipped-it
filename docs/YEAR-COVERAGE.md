# Year-coverage correction

Nikema identified that a 15/20-item feed snapshot did not fulfill the year-rewind promise and authorized fixing it before M3. This supersedes the original brief's collection caps. After reviewing the preview, Nikema separately approved production deploy #2. The verified fix is now live.

## Reviewable result

- Preview: https://year-coverage--shipped-it.netlify.app
- Verified rewind: https://year-coverage--shipped-it.netlify.app/r/Ws5QuzpaxQNtuAml
- Preview deployment: `6b1901d662890b4ce55a06c7`
- Real model: `gpt-4o-mini`, status `ready`.
- GitHub: 35 active owned public non-fork repositories, 960 default-branch commits by the supplied username; complete collection within that scope. Observed history reaches January 3. Private/org-owned/fork/other-branch work remains outside the stated scope.
- Substack: 6 in-period public posts; the public archive was exhausted, rather than assuming its feed was the year.
- Requested period: January 1 through collection time on December 9 UTC (December 8 Pacific). The headline says “2026 so far,” not a completed future calendar year.

## What changed

GitHub enumerates repository and commit pages, keeps repos whose latest push occurred after 2026 eligible for their 2026 history, and counts activity from actual in-period commits. Empty repositories require an explicit empty-repository response; unknown errors are partial coverage.

Substack uses the public website archive with cursor pagination. It follows pages to exhaustion instead of stopping at an old or pinned post. This endpoint is not a documented stable API: schema changes, missing/repeated cursor metadata, failures, and timeouts never silently become complete coverage. RSS is a clearly partial fallback.

YouTube has a paginated uploads-playlist adapter using the official Data API and `videoPublishedAt`. Its tests cover multiple pages, missing items, repeated tokens, and feed-only partial coverage. Live automatic full-history verification is blocked without a YouTube Data API key. The user declined the key request; no key was added and it was not requested again. Users can instead import a public metadata archive. The unkeyed recent feed is never called complete.

Collection totals and highlights are separate: every collected unique in-period item counts, while at most 20 highlights per source enter the compact fact sheet. Trimming highlights cannot change the count or collection completeness. A 40-second source deadline and larger operational page budgets bound work; hitting either explicitly makes collection partial, never an annual total.

The frontend accepts metadata-only CSV/JSON files (`title,date,url`), rejects extra/private-data fields, requires public-sharing confirmation, and includes downloadable examples. Imports replace the matching source fetch, deduplicate identical URLs, reject conflicting duplicates and unsupported URLs, and filter the date period. Their counts describe the supplied records, with explicit “user-supplied” labeling; the app does not claim independent completeness or YouTube channel ownership. Limit: 5,000 records/source, 2 MB total request. Raw platform exports must first be reduced to those public fields; subscriber lists, private drafts, and bodies are not accepted.

## Cache and persistence correction

Collector version and normalized import content are part of the fingerprint, so capped M1/M2 records cannot satisfy new generation requests. Partial collections/recaps retry after five minutes; complete collections and ready complete/imported recaps can refresh after 24 hours. `0003_refreshable_snapshots.sql` removes the unique ready-fingerprint index so corrected snapshots can coexist. The cross-instance generation lease still serializes work. Old share URLs remain readable and immutable; the updated UI labels legacy coverage as partial.

## Verification

- 39 automated tests pass, including 101 repos/10,302 commits across multiple pages; Substack and YouTube pagination; interrupted/repeated pagination; imports beyond highlight limits; user-data rejection; versioned cache identity; partial/complete TTL behavior; old-link preservation; existing rate limits and ownership-secret checks.
- `npm run lint`, `npm run build`, and preview deployment succeed.
- `npm audit --omit=dev`: zero vulnerabilities. Existing development-tool findings remain documented in M1.
- Preview HTTP generation returned 201 and real `ready` output; the public GET response matched exactly.
- Preview home, rewind route, CSV template, and JSON template returned 200.
- A preview import request correctly hit the inherited per-IP generation limit. The import HTTP round-trip was then verified against local Netlify/Postgres using six real public Substack metadata records: count 6, coverage `imported`, public readback identical. Local import slug: `oX98a2vtHaH8Zkmv`. No production rate-limit data was altered.
- Preview uses its own `year-coverage` branch database. This preview check preceded the approved production rollout documented below.

## Production rollout — approved and verified

- Production deploy #2: `6b1903dcbf497bbace9d2f1f`, published at https://shipped-it.netlify.app .
- New verified production rewind: https://shipped-it.netlify.app/r/oGBmINdHfv_XvRbs . POST returned 201 with `ready`, collector version 3, and complete GitHub/Substack scope coverage (35 active repos, 960 commits, 6 posts). Public GET matched exactly.
- Existing M2 share link, new CSV/JSON templates, and home/rewind routes all still return 200.
- Total successful production deployments: **2**. Budgeted deployment credits: 30 cumulative per the brief, plus actual metered usage; this is a budget estimate, not a settled billing reading.
- YouTube full-history automation was subsequently configured and verified on a separate preview; see YOUTUBE-SETUP.md. Activation on the main site awaits the next approved production deploy. Public metadata imports remain available.
- No M3 story-screen work has begun. Stop for its checkpoint approval.

## Primary sources and first-party evidence

- GitHub pagination: https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api
- GitHub repositories: https://docs.github.com/en/rest/repos/repos
- GitHub commit history: https://docs.github.com/en/rest/commits/commits
- YouTube uploads API: https://developers.google.com/youtube/v3/guides/implementation/videos
- YouTube playlist pagination: https://developers.google.com/youtube/v3/docs/playlistItems/list
- Substack export instructions: https://support.substack.com/hc/en-us/articles/360037466012-How-do-I-export-my-posts
- Public Substack archive inspected directly: https://nikema.substack.com/api/v1/archive?sort=new&limit=12 ; current response uses `posts` and `nextCursor`, with the next token passed as `cursor`.
