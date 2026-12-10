# Mixtape rewind and journey preview

Preview: https://journey--shipped-it.netlify.app/r/sample-2026
Jump to the finale: https://journey--shipped-it.netlify.app/r/sample-2026#journey
Fresh generated rewind: https://journey--shipped-it.netlify.app/r/g5yOFuIJq_yCfdxr

## Current Mixtape experience

The preview now uses three steps: **Label**, **Crate**, and **Play**. The tape panel shows all selected tracks (up to nine), with remove controls and a mobile drawer. The searchable crate includes the full saved GitHub catalog—35 repositories in the sample—alongside posts and videos. Suggested tracks are explicitly not a popularity ranking.

Side A starts on demand with the tape label, then the year’s public activity waveform, each selected track in date order, and a closing J-card. It supports pause, seek, replay and reduced-motion manual navigation. GitHub dates represent collected commits, not launches. The shared `#journey` link preserves track IDs; the downloadable share image retains aggregate counts.

GitHub cards and Side A artwork now display cached live-site social images or screenshots, with the mint title fallback when unavailable. See [site-preview architecture and verification](SITE-PREVIEWS.md). Privacy disclosures include preview fetching and Thum.io.

Combined verification: build and lint pass, 58 unit/server tests pass, and the hosted Playwright run passed (the destructive isolated-preview acceptance remains intentionally skipped). Live hosted requests returned social images for `voice-memo`, `case-studies` and `hire-nikema`; an explicit screenshot for `case-studies` returned a PNG and the repeat returned the same cached result. UI interaction tests mock preview responses; these separate hosted checks exercise the real backend.

Preview deploy: `6b1999249396bb713fcfdbbc`. Production remains at deployment #3.

## Earlier implementation history

The following sections describe the pre-Mixtape implementation and subsequent data corrections.

### Original experience

The introduction spotlights an actual project, article and video before the totals. Source screens have richer cards: GitHub descriptions/languages, public Substack subtitles when available, and YouTube thumbnails with click-to-load players. Original links remain available, including if a video cannot be embedded. Missing descriptions are not fabricated.

Visitors can choose up to nine favorite items across the saved highlights. Starting selections span each source's saved dates and are explicitly not a popularity ranking. The copied journey link includes validated public item IDs and opens directly on the finale; it preserves the selections without changing the snapshot or granting editing/deletion rights. The bare URL uses the starting picks. Static OG images continue to show the saved aggregate counts, not a personalized collage.

The finale is an in-browser sequence lasting approximately 33–36 seconds, with month chapters, collected monthly figures, a separate moment for every selected item, and a closing collage. It has pause/resume, replay, previous/next and direct chapter controls. Switching away from the tab pauses playback. Reduced-motion users get manual chapter navigation and no entrance animations. No sound or video export is generated. Videos only play after a separate explicit click.

## Data boundaries

Collection version 4 stores monthly totals before reducing the highlight list. GitHub monthly totals count the collected author/default-branch commits; a repository card's date remains its latest observed commit, not a launch date. Posts and videos use their publication dates; imported repositories use the supplied dates and are labeled dated repo entries. Highlight selection now spans the collected period instead of retaining only the most recent 20. The fact-sheet size cap and complete/partial/imported scope disclosures remain.

Older snapshots remain usable but have no inferred full monthly totals. Their journey explains that it can only represent saved highlights. Months without collected activity are not presented as proof that nothing happened. New requests use a new fingerprint version so old cached snapshots cannot silently stand in for enriched data.

The pinned sample was refreshed directly from complete public sources: 35 repositories, 960 commits, 6 posts and 17 videos. A real hosted generation independently returned ready with version 4; monthly sums matched 960 commits, 6 posts and 17 videos. Eleven retained project descriptions and five article subtitles were available.

## Verification

- 50 server/data/rendering tests: all-item monthly aggregation, period-spanning highlight selection, curation round trips and ID validation, old-snapshot behavior, and one chronological moment per selected favorite, plus existing collection/ownership/security checks.
- Browser checks cover selection sharing, direct finale links, timed transitions, pause/seek/replay, ending collage, reduced-motion mobile overflow/accessibility, and click-to-load embed host, alongside existing story/privacy checks.
- Desktop and mobile layouts and loaded YouTube thumbnails were visually inspected. The animated chapter's and closing collage's settled accessibility checks pass.
- Build and lint pass. Actual hosted generation verifies metadata and monthly totals without changing production.

Thumbnail requests go to i.ytimg.com; player requests go to YouTube's privacy-enhanced embed host only after interaction. The privacy disclosure was updated accordingly. Implementation follows [YouTube's official embed guidance](https://support.google.com/youtube/answer/171780?expand=PrivacyEnhancedMode&hl=en).

Production is unchanged at deployment #3. This preview needs review and a separate production approval before deployment #4. Implementation remains in the local workspace.

## Full GitHub favorites picker correction

Collection version 5 retains a full GitHub repo catalog separately from the shortened narrative highlights. The picker and shared journey ID validation use the full catalog; the AI receives only the bounded summary. All 35 collected sample repos are now selectable, with name/description search and a “Browse all 35 repos” button. The nine-favorite limit remains. Existing saved snapshots without catalogs are labeled as older limited selections and need a new generation to collect the full picker. Neither old snapshots nor production records were modified.

Tests cover a repo omitted from the 20-item summary being selected, copied into a journey link and rendered in the finale; a 100-repo imported catalog survives summary budgeting without entering the model projection. The pinned sample was refreshed through read-only public API requests using existing local GitHub access after the anonymous API allowance was exhausted. No new credential was created, persisted or deployed.

## Selection visibility correction

The introduction previews one favorite per source, but the selection total counts every source. Added an always-visible “All selected favorites” panel to intro, source and finale screens: all selected titles, per-source totals, and individual remove controls. Source picker counts now explicitly say how many are selected here versus overall. Editing the selection on the finale restarts its playback state, avoiding stale frames. Browser coverage verifies all nine entries, removal from a different source, count updates, and the resulting collage.

## Prepared artwork playback

Selected GitHub, Substack and YouTube artwork now starts loading while the user browses the rewind. Crate previews and playback share per-visit metadata/image promises. Same-origin preview images are downloaded into decoded object URLs so the no-store image endpoints are not fetched again for each slide; YouTube thumbnails are decoded ahead of time as well.

Starting playback waits up to three seconds for pending selected artwork, with an accessible “Preparing your tape…” status. The run snapshots the ready artwork. Anything still pending uses a text card for that entire run, including chapter navigation; late images cannot replace visible text mid-slide. Replay takes a new snapshot and can use artwork that completed meanwhile. No extra account, screenshot provider or generation call is introduced.

Validation: build/lint and 62 unit tests pass. The 19 existing hosted browser checks passed; both new delayed-artwork checks passed after correcting a test locator. Those tests cover GitHub and Substack preparation limits, stable fallbacks after late delivery, replay reuse and one image request. A real hosted check started in approximately 1.5 seconds and displayed Substack artwork from an in-memory blob URL. Production remains unchanged.

## Tape motion

Adding a track flies its artwork from the crate into the tape (`src/lib/tapeMotion.ts`). Playing drops the cassette into a deck whose reels wind from left to right as tracks pass; replaying winds the year back first. Totals roll like a tape counter, and the generation wait shows a tape being recorded, without a percentage because the server does not report one. The rewind is a single continuous scene rather than flashing back through every track. Motion is decorative: state changes first, choosing a chapter cancels any sequence, and reduced motion skips all of it. Covered by `e2e/motion.spec.ts`.

## Video export

The Play step can save the tape as a 1080×1920, 30 fps H.264 MP4, with an optional soundtrack. `src/lib/videoScene.ts` draws every frame as a pure function of time, so it is independent of the on-screen CSS animation; `src/lib/videoExport.ts` loads artwork and fonts, encodes with WebCodecs through [Mediabunny](https://mediabunny.dev) (MPL-2.0, loaded only on the Play step) and returns a file. Nothing is uploaded and no server renders anything. Length is 9–30 seconds depending on the tape.

Sample and partial rewinds carry a badge on every frame, and the ending repeats the coverage statement. Screenshot credits match playback. YouTube images are fetched as CORS blobs at a larger size; a track whose artwork does not arrive uses its title card. Browsers without an H.264 encoder get an explanation and keep the link and image. `e2e/video.spec.ts` exports, plays and downloads a real file, and skips only where the browser build cannot encode.

## Sound

Off by default. `src/lib/tapeSynth.ts` synthesises everything (deck keys, the cassette seating, rewind chatter, a soft four-chord loop and one bell note per track), so there are no audio files or licences. `src/lib/tapePlayer.ts` plays it live; no audio context exists until a visitor turns sound on, the choice is kept in that browser's `localStorage`, and nothing starts without a click. The loop's layers follow collected public activity relative to the year's own busiest month: quiet months keep only the keys, busy ones add bass, drums and sparkle. Tempo is derived from track length so each track lands on a beat.

`src/lib/videoSound.ts` renders the same instruments offline for the video when its soundtrack box is ticked. Audio is AAC; browsers that cannot encode it (Safari before 26) load `@mediabunny/aac-encoder` (about 1.1 MB, MPL-2.0) at that moment only. With reduced motion the tape is stepped manually, so only the deck's clicks are heard.

## Tape design, titles and liner notes

The Label step offers five shell colors, four stickers and a tape title; the Play step takes one line per track. Nothing is stored on the server: it all lives in the share link (`src/lib/personal.ts`). Picks, shell and sticker are query parameters checked against fixed lists, so the server can draw them in previews.

**Titles and notes are deliberately kept after the `#`.** Anyone can edit a link, so free text in the query would let a stranger put words on someone's share image, served from our domain under their name. After the `#` it never reaches the server, so it cannot appear in metadata or images, and a tape opened from such a link says the words came from whoever shared it. Text is rendered as plain text, limited to 40 and 100 characters, and stripped of control and direction-changing characters. Do not move it into the query or the share image without adding ownership checks.

A tape with notes gets 2.4–3 seconds per track in the video so they can be read.
