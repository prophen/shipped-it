# GitHub live-site previews

Available on the [Mixtape preview](https://journey--shipped-it.netlify.app/r/sample-2026). Production is unchanged.

## Behavior

For a repository in the saved rewind, the server checks its public GitHub homepage and description. When these yield no candidate, it reads public README links, prioritizing demo and live-site links. Up to five candidate sites are retained. It reads the chosen page’s social image metadata first, then requests a screenshot from Thum.io when no usable social image is available. No new API key or paid account is required.

Crate cards fetch lazily near the viewport; Side A artwork fetches when mounted. Missing or failed previews preserve the existing mint fallback. Successful card previews offer another discovered site (when available), “Use screenshot instead”, and “Hide preview”. Options affect this visit, not the saved rewind. When no preview can be displayed, the component returns to the fallback and does not expose these options. Art previews have no options menu.

## Fetching and cache boundaries

`/api/site-preview` only accepts repository IDs present in the requested saved rewind. An alternate URL must match a discovered candidate. GitHub credentials are used only for fixed GitHub API requests, never for external sites.

External fetches require HTTPS, public DNS answers, and default ports. Local, private, reserved and link-local addresses are blocked; each redirect is checked again. Requests pin a validated address while retaining hostname/TLS verification. Deadlines and body-size limits bound fetching. Social images must have allowed raster MIME types and matching PNG, JPEG or WebP signatures; SVG and HTML are rejected. Images are cached and served through the app rather than loaded from arbitrary image hosts in the browser.

Migration `0005_site_previews.sql` adds the cache and screenshot budget tables. Successful metadata/images are cached up to 24 hours, negative results for 15 minutes. A generation lease avoids duplicate concurrent image creation. Image GETs read the cache only, and saved-rewind existence is checked before returning bytes. Apply local migrations with `npm run db:migrate`; Netlify applies remote migrations during deployment.

The app permits at most 900 new screenshot attempts per UTC month **per database**. Preview and production databases have independent counters; this is not a global provider-account meter. Cached views do not request another provider screenshot. Thum.io availability and its free service allowance remain external constraints; exhausted budgets or failures leave the fallback in place. Netlify function/database usage still counts toward hosting usage.

Provider references: [Thum.io service](https://www.thum.io/) and [URL API documentation](https://www.thum.io/documentation/api/url). The integration uses the no-account, nonanimated PNG endpoint and does not enroll in a paid plan.

## Verification

- Build and lint pass; 58 unit/server tests pass, including URL/IP rejection, candidate discovery, social-image parsing/signature checks, screenshot fallback, cache expiry and concurrent budget enforcement.
- Hosted Playwright run passed. UI tests use mocks for deterministic preview rendering, alternate-site selection, screenshot mode, hide, failure fallback, Side A artwork and accessibility. Destructive deletion acceptance remains skipped outside its isolated environment.
- Real hosted sample requests returned social images for `voice-memo`, `case-studies` and `hire-nikema`.
- A real hosted `mode=screenshot` request for `case-studies` returned HTTP 200 and image/png; the repeated request returned the same cached metadata.
- Combined preview deployment: `6b1999249396bb713fcfdbbc`.

## Updated repository links

Repository link discovery is cached for five minutes independently of the 24-hour image cache. API endpoints are excluded as preview destinations; explicit public GitHub release pages are supported for native apps. Hosted checks verified social PNGs for `dot-md` at `dotmd.page` and `pastebot-remix` at its v0.5.0 GitHub release. Existing open tabs retain their per-visit artwork cache; reload the page after repository metadata changes.
