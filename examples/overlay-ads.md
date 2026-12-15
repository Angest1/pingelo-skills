# Example: a project skill (overlay) for AdSense

> Illustrative example of `templates/project-skill.md`, adapted from a real production skill and anonymized. It shows the level of detail that makes a project skill useful: concrete files, rules with reasons, accepted risk, manual steps and traps. Notes in `[brackets]` explain the technique and are not part of a real skill.
>
> The Control coverage table is filled only from what the original text states. Controls the original does not mention are marked `gap` ("not stated, confirm"): this is how reconciling a legacy skill with the base library surfaces missing work. Paths are examples.

---
name: ads
description: Google AdSense - placements, audience policy (visitors and Basic accounts), the backend ads config and per-placement slots, /ads.txt and the account meta tag, the strict nonce CSP of ad documents, consent (marketing category plus Funding Choices), the script lifecycle and the manual AdSense steps. Read before touching ads, `AdSlot`, `services/ads.ts`, `ads-config.ts`, the ad CSP in `app.ts`, or the `ADS_*` and `ADSENSE_*` variables.
metadata:
  kind: project
  extends: google-adsense
---

[Technique: the description names files, symbols and variables, so an agent that is about to touch them loads the skill. Vague descriptions never trigger.]

# Ads (Google AdSense)

## Purpose and scope

Ads are shown to visitors without a session and to Basic accounts (backend `adsExposure === 'ads'`), only after they accepted the advertising cookie category. Pro and Enterprise accounts, platform admins, a subscription still resolving, a profile that has not loaded, and every sensitive route get none. Plans are decided by the `adsFree` capability, never by name, and always by the backend (`resolveAdsExposure`).

| Placement | Where | Routes |
|---|---|---|
| `marketing-mid` | Product pages, between feature sections and FAQ | product pages |
| `landing-bottom` | Landing page, after the closing call to action | `/` and `/es` |
| `planner-sidebar` | End of the planner panel, above the sticky action button | planner and app home |
| `home-grid` | End of the app home grid | app home |

Never on admin, billing, auth, settings, driver screens, legal pages or map controls. Sensitive prefixes are defined once and also purge the ad library (see lifecycle).

[Technique: a table of placements and routes. Audience and exclusions are the decisions nobody can infer from one file.]

## Files

```
packages/shared/src/domain/ads.ts        placement ids, publisher id pattern, PublicAdsConfig, resolveAdsExposure
apps/api/src/application/ads-config.ts   resolveAdsConfig (public config and slots), resolveAdsPreview
apps/api/src/presentation/site/ads-txt.ts        GET /ads.txt handler
apps/api/src/presentation/site/csp-nonce.ts      per-response nonce, withScriptNonce
apps/api/src/app.ts                      ad-document CSP vs default CSP
apps/web/src/services/ads.ts             availability policy, script lifecycle, guardAdsRoute
apps/web/src/components/Ads/AdSlot.tsx   explicit slot or preview box
apps/api/tests/ads.spec.ts               server rules
apps/web/src/services/ads.spec.ts        client rules
```

[Technique: a path, then its responsibility. The sync check reads these paths to know when this skill may be stale.]

## Rules

Server:

- `ADS_ENABLED=false` by default. The public config resolves only in production, on an indexable deployment, with the publisher id, the marketing slot and `ADS_CMP`; otherwise it is `null` and the client does nothing. Ids are public, never secrets.
- `/ads.txt` and the account meta tag need only `ADSENSE_PUBLISHER_ID` in an indexable production deployment, even with ads disabled, because Google verifies the site before approval. If `/ads.txt` returns 404: the variable is missing in the production env file, the environment is not production, or indexing is off.
- AdSense supports only a strict CSP. Ad documents get a variant (nonce plus `'strict-dynamic'`, `frame-src` and `connect-src` admit `https:`); every other route keeps the default CSP. Ad responses are `no-store` without ETag (a 304 would reuse a body with another nonce). The CSP code never lists ad hostnames; tests fail if it does.

Client:

- `resolveAdsAvailability` is the single policy: no config, route outside the placement, audience not allowed, or no marketing consent each return a distinct reason.
- Script lifecycle: the first visible slot loads the consent message and then the ad library through the consent manager (category marketing, loaded once). A loaded library cannot be unloaded, so the document reloads once when the last slot is released and plan, session or consent no longer allow ads, or when a sensitive route is entered.
- The slot reserves 250 px (no layout shift), is labelled, never wraps navigation or product actions, and collapses when no ad is returned. Auto ads stay off; placements are explicit.
- Changing the consent copy bumps the policy version; privacy and cookie texts must keep describing the real behavior.

## Control coverage

| ID | Status | Evidence | Notes |
|---|---|---|---|
| ADS-01.1 | partial | | Account-level; see Manual steps. 2-step verification and notification address not stated, confirm |
| ADS-01.2 | met | `apps/api/src/presentation/site/ads-txt.ts` | Served from the same configuration as the meta tag |
| ADS-01.3 | met | `apps/web/src/services/ads.ts` | Consent message loaded through the consent manager before the library |
| ADS-01.4 | met | `apps/web/src/services/ads.ts` | Marketing category; policy version bumped when copy changes |
| ADS-01.5 | gap | | Under-age and child-directed handling not stated, confirm and implement or mark n/a with the reason |
| ADS-01.6 | accepted | `packages/shared/src/domain/ads.ts` | Ads appear on app screens (planner panel, app home) for free accounts; screens are not pure content pages. Policy risk to review with the AdSense account; mitigations: never on sensitive routes, never beside primary actions |
| ADS-01.7 | partial | `apps/web/src/components/Ads/AdSlot.tsx` | Never wraps navigation or actions; spacing from controls on mobile not stated, confirm |
| ADS-01.8 | gap | | Invalid-traffic safeguards (no self-clicks, test mode in staging) not stated |
| ADS-01.9 | n/a | | Product pages are first-party content; no user-generated content shown beside ads |
| ADS-01.10 | gap | | Robots rule for the AdSense crawler not stated |
| ADS-01.11 | met | `apps/web/src/services/ads.ts` | Privacy and cookie texts (EN and ES) must describe the real behavior |
| ADS-01.12 | met | `apps/web/src/components/Ads/AdSlot.tsx` | 250 px reserved, collapses when unfilled |
| ADS-01.13 | met | `apps/api/src/app.ts` | Strict nonce CSP on ad documents only; no host lists (tested) |
| ADS-01.14 | gap | | Policy center review owner not stated |
| ADS-01.15 | met | `packages/shared/src/domain/ads.ts` | Backend `adsExposure`; unresolved states show no ads |
| ADS-01.16 | met | `apps/web/src/services/ads.ts` | Sensitive prefixes purge the library by reload |
| ADS-01.17 | met | `apps/api/src/application/ads-config.ts` | `ADS_ENABLED` off by default; preview flag documented to turn off after review |
| ADS-01.18 | met | `apps/api/src/presentation/site/ads-txt.ts` | Meta tag and `/ads.txt`; no script snippet |
| ADS-01.19 | met | `apps/api/src/presentation/site/csp-nonce.ts` | Per-response nonce, `no-store`, no ETag |
| ADS-01.20 | met | `apps/web/src/services/ads.ts` | Placement registry in `PLACEMENT_ROUTES` and shared ids |
| ADS-01.21 | accepted | | See Accepted residual risk |

[Technique: every base control gets a row. `gap` rows are the to-do list; `accepted` rows point to a decision. Rows are never deleted to hide a gap.]

## Accepted residual risk

A third-party script in the top window shares the origin: on pages with ads it can in principle read the DOM and call the API with the visitor's cookies (tokens are httpOnly, but same-origin requests carry them). Accepted because the product requires ads for visitors and free accounts. Mitigations: ads only for audiences the backend confirmed, never on sensitive routes (the library is purged by reload), the strict nonce CSP only on ad documents, httpOnly tokens plus a client-header check, sensitive actions that re-authenticate. The relaxed `connect-src` on ad documents also weakens exfiltration limits there. If this is not acceptable for a screen, keep it out of the placement routes.

## Manual steps

1. AdSense > Sites: add the production domain and verify with the meta tag or `ads.txt` (both served once the publisher id is deployed).
2. Wait for approval; create an ad unit and copy its numeric slot id (optionally one per placement).
3. Production env file: publisher id, slot ids, `ADS_CMP`, then enable ads and redeploy.
4. Privacy and messaging: publish the consent message for the domain (needed for EEA, UK and Swiss traffic). Turn auto ads off.
5. Check in a clean browser: accept advertising and see a slot; none for a paid account, after rejecting, or on sensitive routes; no CSP violations in the console before announcing it live.

## Common errors / traps

- A new executable script in a prerendered ad document works because the nonce helper marks it; an inline script needs a hash.
- Adding a placement: extend the shared placement ids, the slot mapping in the config resolver, the client route table and, if it lives on a new document, the list of ad documents.
- Never add pop-ups, interstitials, sticky or overlay ads, or ads that cover the map, controls or content.
- Pages served from the static shell keep the default CSP, so the ad library would be blocked there.
- Do not read the plan on the client to decide ads; the backend flag is the answer.

## Upstream candidates

- [x] `google-adsense`: Google supports only a strict nonce CSP for ad code; no host allowlists (promoted as ADS-01.13)
- [x] `google-adsense`: server-side audience decision, sensitive-route purge by reload, single off-by-default switch, meta-tag verification, nonce documents `no-store`, explicit placement registry (promoted as ADS-01.15 to ADS-01.20)
- [ ] `google-adsense`: ads inside an authenticated app for free accounts need an explicit policy-risk review (promoted as a note in ADS-01.6; confirm with Google's current policy text)
