# Remediation 49: AI crawlers and generative engine optimization (GEO)

Controls: SEO-02.1 to SEO-02.20 | Skill: `.agents/skills/ai-crawlers-geo/SKILL.md` (read it first if present; otherwise follow this prompt)

Goal: AI search and answer engines can reach, read and cite the public site; private areas and staging stay closed; bot traffic is verified and measured; nothing is cloaked or manipulated. No citation or ranking is promised.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands. Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Write the report to `.agents/remediation-reports/49-ai-crawlers-geo-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- The AI bot policy (which classes are allowed) is the owner's decision: ask before changing it, and record it in `docs/compliance-profile.md`.
- Anything only a human can do (Bing Webmaster verification, external profiles, counsel review) goes under "Human actions required".

## Step 1: Analyze (read-only)

1. Read robots generation and list every AI token it names, grouped by class (search and answer, training, user-triggered, unknown scrapers). Flag search bots that are blocked and any group that lacks the private `Disallow` lines.
2. Compare a browser request with a bot user-agent request for the home page and one content page (SEO-02.5).
3. Check whether denied bots get a hard block and whether claimed bot identities are verified (SEO-02.4, SEO-02.7).
4. Check server rendering of the main content and links with JavaScript disabled.
5. Inventory the entity markup (`Organization` `@id`, `sameAs`) and compare names and descriptions with the external profiles.
6. Check `llms.txt`, Markdown alternates, `/.well-known/security.txt`, the feed, IndexNow and Bing verification.
7. Check analytics for an AI referral channel and logs for a bot access record.
8. Search templates for hidden text and AI-directed instructions.

## Step 2: Fix

1. Generate robots groups from one maintained list per the recorded policy; repeat private `Disallow` lines in every allowing group; keep `Sitemap:`.
2. Add a 403 block for denied bots and identity verification (published IP ranges or reverse plus forward DNS) with a cached, time-limited refresh.
3. Add the bot access log (no full IP) and the AI referral channel.
4. Server-render any public content that only appears after JavaScript.
5. Unify the entity: one `Organization` node with a stable `@id` referenced from every page; correct `sameAs`; matching visible dates.
6. If chosen, generate `llms.txt`, `llms-full.txt` and Markdown alternates from the content source with canonical `Link` headers.
7. Publish `security.txt` per RFC 9116 with a monitored `Expires`.
8. Wire IndexNow on publish, update and delete; add the Bing verification value from configuration.
9. Remove hidden or AI-directed copy and any fabricated claims.
10. Add automated checks: the user-agent comparison test, the robots private-path check per group, and the well-known file status checks.

## Step 3: Verify

Run the skill's Verification list and attach the evidence (command output, test names) to the report.
