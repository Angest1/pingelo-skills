# Legal and Business Operations Checklist (non-code)

Code cannot satisfy these. Track each one in `docs/compliance-profile.md`. Nothing here is legal advice; confirm with counsel in each target market. Facts below were checked on 2026-10-13; re-verify before relying on them.

## Before launch

- [ ] Operating entity exists and is named in the Terms, footer and invoices (razon social, tax id, address).
- [ ] Counsel reviewed Terms of Service, Privacy Policy, Cookie Policy, Refund and Cancellation Policy for each target market. Engineering supplies mechanics (`legal-pages-consent`); counsel approves wording.
- [ ] Data processing agreements signed with each vendor that touches personal data (payments, email, geocoding, hosting, error tracking, analytics). Keep them with `docs/third-parties.md`.
- [ ] Tax setup confirmed with an accountant (Chile: electronic invoicing with the tax service, IVA treatment of the subscription).
- [ ] Trademark and domain: name searched in the target registers (for example Chile's INAPI, WIPO, USPTO); domain registered with registrar MFA and domain lock.
- [ ] Insurance considered: cyber liability and technology errors and omissions.
- [ ] Incident contacts and the breach notification procedure agreed (`monitoring-incident`).

## Conditional registrations and duties

| Duty | Applies when | Fact to verify | Owner |
|---|---|---|---|
| DMCA designated agent | The service hosts user-submitted content visible to others | Registered at the US Copyright Office directory, fee 6 USD, renewal every 3 years; agent details also published on the site | |
| Parental consent and age policy | Minors plausible | COPPA covers under 13 in the US (penalties up to 53,088 USD per violation at 2025 levels, still in force in 2026; amended rule compliance since 2026-04-22). Chile's Ley 21.719 treats data of children under 14 specially | |
| Commercial email rules | Marketing email | CAN-SPAM penalties up to 53,088 USD per email at 2025 levels; Gmail and Yahoo bulk sender rules require authentication and one-click unsubscribe | |
| Auto-renewal rules | Subscriptions | ROSCA and state auto-renewal laws apply; the FTC click-to-cancel rule was vacated in July 2025, so confirm the current federal state | |
| Wiretap claims for tracking | US visitors, tracking, replay or chat | California CIPA claims at 5,000 USD per violation; SB 690 passed the legislature on 2026-08-28 and narrows pen-register claims only; check whether it was signed | |
| Chile data protection law | Chilean users | Ley 21.719 legal in-force date 2026-12-01; a government bill filed 2026-09-01 proposes 2027-12-01; check its status and prepare either way | |
| Other LatAm and EU data laws | Users there | LGPD (Brazil), LFPDPPP (Mexico), GDPR (EU), others per `compliance-scoping` | |
| Worker monitoring | Tracking drivers or employees | Labor counsel reviews notice, purpose and retention | |
| Store policies | Publishing on Google Play | Data safety form, background location declaration, target audience, current testing requirements for new developer accounts | |

## Recurring

- [ ] Quarterly: run `00-run-all.md` or at least `11-full-security-audit.md`; review accepted risks.
- [ ] Quarterly: restore drill for backups.
- [ ] Every 3 years (or the calendar date you set): DMCA agent renewal.
- [ ] Yearly: re-read the privacy policy against the data inventory; review vendor list and DPAs.
- [ ] On each new market or feature: update `docs/compliance-profile.md` first.
- [ ] After any incident: post-incident review and breach register entry.

## Honest limits

No checklist protects you "100 percent". It removes the cheap, common, well-known causes of lawsuits and fines (the ones that plaintiffs and regulators find with a browser and a scanner) and gives you evidence of diligence. Residual risk is reduced further by counsel review, insurance and keeping the profile current.
