# Remediation 29: SEO technical eligibility and Search Console

Controls: SEO-01.1 to SEO-01.20 | Skill: `.agents/skills/seo-search-console/SKILL.md` (read it first if present; otherwise follow this prompt)

Goal: public pages are crawlable, indexable and correctly described; private areas, share links and staging are never indexable; Search Console is set up and reviewed. No ranking is promised: this prompt removes technical blockers.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/29-seo-search-console-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze (read-only)

1. Build the indexability map: list URL patterns as public and indexable, public but noindex, or private (application, admin, API, internal search, share links, invitations, reset links, staging and preview hosts). Ask the human only where the code does not say.
2. Run `bash .agents/audit/scan.sh seo` (repository) and, if a live URL exists, `bash .agents/audit/scan.sh seo https://<domain>`.
3. Check the rendering model: server rendering, static generation, prerendering or a client-only shell. For client-rendered public pages, record that the URL Inspection live test must confirm the content and links are visible.
4. Check robots rules, sitemap generation and contents (only canonical 200 URLs), canonical tags, redirect rules (scheme, host, trailing slash), 404 behavior (real status codes), `noindex` usage (meta and `X-Robots-Tag`), per-environment gating, titles, descriptions, headings, `lang`, `hreflang`, structured data, social tags, link attributes on user-generated links.
5. Check private areas and staging: how they are protected, what headers they send, whether any appear in `site:` queries.
6. Check performance signals relevant to vitals (see `.agents/skills/performance-review/SKILL.md`) and layout shift from ads (see `28-google-adsense`).
7. Check URL changes planned or recent: redirect maps, old sitemaps.

## Step 2: Fix

1. robots: create or fix `robots.txt` (environment-aware generation): production allows crawling of public content and declares the sitemap; staging and previews are fully disallowed. Never ship a staging file to production; add a check in CI or post-deploy that production is not `Disallow: /`.
2. Private areas and secret-bearing URLs: send `noindex, nofollow` (header at the proxy or meta tag) and a strict referrer policy on application, admin, API, share-link, invitation and reset routes; keep them out of the sitemap. Do not rely on `Disallow` to deindex linked pages.
3. Staging and previews: authentication plus `X-Robots-Tag: noindex, nofollow`.
4. Sitemap: generate from the route or content source, only canonical indexable 200 URLs, accurate `lastmod`, split with an index above 50,000 URLs or 50 MB; declare it in robots.
5. Canonicals and redirects: self-referencing absolute canonicals; one scheme and host with a single 301; consistent trailing slash and parameter handling; no chains or loops; real 404 or 410 pages (see `13-legal-pages-clickwrap`).
6. Rendering: server-render or prerender public pages that are client-rendered; links as real anchors.
7. Metadata: unique title and description per indexable page, one `<h1>`, `lang`, viewport, social tags with absolute image URLs; `hreflang` with `x-default` for multi-language sites.
8. Structured data: valid JSON-LD that matches visible content for applicable types; no fabricated ratings or reviews.
9. Remove thin, duplicate or programmatically generated low-value pages or give them unique substance; mark user-generated links `ugc nofollow`.
10. Add automated checks: a test that public templates lack `noindex`, private templates have it, and the sitemap URLs return 200.

## Step 3: Verify

- Live scan: robots and sitemap return 200, no `noindex` on public pages, a random path returns 404, single-hop redirects.
- Private share links and staging return `noindex` and do not appear in `site:` searches over time.
- Structured data passes the Rich Results Test; the URL Inspection live test shows main content and links.
- Re-run `scan.sh seo`; paste before and after output.

## Human actions required

- Search Console: add the domain property and verify it with the DNS TXT record; add a second owner; submit the sitemap; inspect key templates; configure email alerts; review Page indexing, Performance, Core Web Vitals, Security issues and Manual actions weekly.
- Remove staging or private URLs already indexed with the removals tool (temporary) while the `noindex` and authentication changes take effect.
- For domain or URL migrations: approve the redirect map and use the change-of-address step for domain moves.
- Content, authority and competition decide ranking; schedule content work separately.

## Done when

The indexability map is implemented and tested, public pages pass the live checks, private areas and staging are protected, and Search Console is verified with a weekly review owner.
