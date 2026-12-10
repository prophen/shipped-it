# App-owned YouTube API key — configured and verified

Nikema explicitly chose setup of an app-owned YouTube API key. Visitors do not need their own keys or Google login.

## Configuration

- Dedicated Google Cloud project: `shipped-it-2026-prophen` (project number `804383102995`), created under the existing authenticated Google account.
- Enabled YouTube Data API v3 and API Keys API.
- Active key resource: `projects/804383102995/locations/global/keys/shipped-it-youtube-server`.
- API restriction: `youtube.googleapis.com` only. No browser referrer restriction is applied because requests originate in Functions; no static outbound-IP restriction is configured for Netlify's dynamic outbound addresses.
- Local value is in ignored `.env` with mode 0600. Netlify site configuration contains `YOUTUBE_API_KEY` for production, deploy-preview, and branch-deploy contexts.
- The Free plan rejected specific Functions-only environment scopes. Configuration therefore uses standard all-scope environment storage, with no `VITE_` prefix. Only server code reads the variable. Hosted browser bundles and public recap JSON were checked and contain no key.
- No billing account was linked, no plan upgrade was made, and no additional production deploy was made during this setup.

The first key was unexpectedly printed by gcloud's status output. It was revoked and replaced before use; a request with that revoked key returned HTTP 400. Replacement credential output was suppressed and temporary credential-bearing artifacts were removed. Do not restore the revoked `shipped-it-youtube` key.

## Verification

Local collection and a real Netlify-hosted preview both exhausted the channel's uploads playlist and collected **17 public videos published in 2026**, from September 7 through December 8. Both report `method: youtube-uploads-api`, `completeness: complete`, and no collection truncation.

Verified preview rewind: https://youtube-history--shipped-it.netlify.app/r/TsWiybOtrXC5miib

Its narrative used the deterministic fallback; the YouTube collection itself was complete. POST returned 201, and public GET matched the saved record. The `youtube-history` preview database's inherited rate-limit rows were cleared solely for verification; no production rate-limit state was changed.

## Activation status

The production environment value is configured, but already-deployed Functions require redeployment to receive it. Production deployment count remains **2**. Activate with the next approved production deploy, either a dedicated deploy #3 or bundled with M3 to preserve the deployment budget. Nikema subsequently approved bundling activation into M3. M3 preview verifies all 17 videos with the app-owned key; production activation remains bundled into the next approved production deployment.

Google Cloud management: https://console.cloud.google.com/apis/credentials?project=shipped-it-2026-prophen

The existing public CSV/JSON import path remains the keyless alternative.

## Production activation verified

Activated with the approved combined M3/M4 production deploy #3 (`6b190e8b135b195921acebbf`). Fresh production rewind https://shipped-it.netlify.app/r/xOBS2g7weidiwQQb collected all 17 videos through youtube-uploads-api and completed with gpt-4o-mini. No visitor-provided key is needed.
