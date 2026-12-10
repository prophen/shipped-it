# Substack cards and covers

The crate now presents posts as editorial clippings: a real public social cover when available, a larger serif headline, a publication/date byline and a short excerpt. The saved subtitle takes precedence over current public sharing descriptions. No excerpt or cover is invented. If publication metadata is absent, the source hostname is shown. Without a usable cover, the card uses a text-first layout. Mobile cards use a single column when articles are present so headlines stay readable.

Selected articles use the same cover during playback; missing artwork falls back to a typographic title. The nine-track cap, saved facts and selection links are unchanged. Existing rewinds benefit without being regenerated.

`/api/article-preview` requires a Substack item in an existing public rewind. It reads only the saved article URL, strips query/hash data, uses the same public-DNS validation, pinned HTTPS requests, redirect checks, deadlines and byte limits as project previews. Publication names come from `og:site_name` or article publisher structured metadata. Descriptions and images come from public social metadata. No subscription endpoint, paywalled body or screenshot service is used.

Raster images must have matching PNG/JPEG/WebP signatures and MIME types. Bytes are served through the app; the browser does not contact the original cover host. Cached covers last up to 24 hours, image-less results 15 minutes. The existing preview cache migration is reused. Image requests only read cache and recheck saved-rewind membership; arbitrary URL parameters cannot turn the endpoint into a proxy. Public display metadata never enters model prompts or changes annual totals. The privacy page describes this fetching.

Verification: build and lint pass; 62 unit/server tests pass. New tests exercise public metadata parsing, publisher metadata, unsafe cover rejection, malformed images and denied pages. Browser verification passed 19 tests (18 in the full run plus the corrected article playback check; both new article tests passed on recheck), with one destructive acceptance test intentionally skipped. Checks cover artwork, fallback, playback, mobile overflow and accessibility; other UI tests mock article responses to stay deterministic. The separate hosted check verifies real Substack artwork, publication metadata and same-origin image responses.

Preview: https://journey--shipped-it.netlify.app/r/sample-2026 (Crate → Posts). Deployment `6b19a732174105358f6bd092` also includes the completed Mixtape design/copy refinement. Production remains unchanged.
