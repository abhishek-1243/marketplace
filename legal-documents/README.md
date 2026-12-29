# Soundfuel legal documents — DRAFTS FOR LAWYER REVIEW

> **Status: draft, under legal review.** These documents were prepared as a starting point for review by qualified
> Indian counsel before any user onboarding, payment or payout goes live. They are not legal advice.
>
> **Published as drafts.** At the owner's request, the documents are shown on the website (`/legal`, plus `/terms`,
> `/privacy`, `/refund-policy`, `/delivery-policy` and `/copyright`) with an "under legal review" notice while the review
> takes place. The site renders these Markdown files directly (see "How the website uses these files"), so edits here
> appear on the site at the next deploy. Do not ask anyone to accept them, or open payments, until counsel has approved
> them.

They are original Soundfuel text, written to match how the Soundfuel product actually works (see "Product facts the
drafts rely on" below). They were informed by:
- public research on comparable Indian marketplaces (`docs/LEGAL_RESEARCH.md`);
- four reference licences supplied by the owner (beat WAV, beat WAV + stems, beat exclusive, and sound-kit WAV) from
  another Indian marketplace.

The reference licences were used for structure and coverage. No clause text was copied. See "Reference licences: what
was adopted and what was changed" below.

## Reference licences: what was adopted and what was changed

**Adopted** (in Soundfuel's own wording) into 04 and 05:
- Copyright Act, 1957 definitions; Underlying Works; Performances; New Composition / New Master; Derivative Works.
- A licence ID and an electronic-record clause.
- Payment to the platform counts as payment to the licensor; the licence ends automatically if payment is reversed or
  refunded.
- A writer's-share table (writer, share, society/IPI number); each party administers its own share; the licensor bears
  co-writers' claims.
- Delivery quality specifications and a sample disclosure table.
- Mutual use of approved names for credit and promotion.
- Licensor warranties, including society membership; sample clearance is the licensor's responsibility, with a full
  refund to the licensee if a sample was not cleared.
- Breach cure period; disgorgement of income from unlicensed exploitation.
- Exclusive: master rights in the New Masters to the licensee; disclosure of earlier non-exclusive licences, with the
  exclusive licensee not taking down those recordings; listing withdrawn.
- Sound kit: unlimited, perpetual, royalty-free use with a 0% default writer's share; no redistribution of the sounds;
  no registration of the sounds with content-ID systems or societies; files may be shared with collaborators.

**Changed, because the references had problems:**
- **Governing law:** the references use "the laws of the Licensor's resident country". Replaced with Indian law and
  arbitration in [[CITY]] for certainty.
- **Cure period:** the references say both 7 and 5 business days for curing a breach. The drafts use 7 consistently.
- **Exclusive licence wording:** the reference exclusive licence states in one clause that its rights are granted "on
  a non exclusive basis". Removed.
- **"Work made for hire":** this is a US concept the references use for the exclusive master. Replaced with an
  assignment under section 18 of the Copyright Act, 1957 (counsel to confirm).
- **US/Canada mechanical royalties:** the references set statutory mechanical rates for the US and Canada. Omitted as
  inapplicable to Indian releases (counsel to confirm).
- **Minors:** the references allow minors through guardians. Soundfuel drafts require all parties to be 18+ (see
  question 6).
- **Uncleared samples:** the references require beats to be free from unauthorised samples. Soundfuel's product
  likewise has no "uncleared" option, so 09 now prohibits uncleared samples outright.
- **Earlier licensees' email addresses:** the reference exclusive licence lists them. Replaced with names and dates only,
  for privacy (DPDP Act).
- **Platform disclaimer and indemnity:** the references include a broad clause requiring the parties to indemnify the
  platform. Narrowed to a statement of Soundfuel's role; the Terms of Service govern platform liability.

**Product differences to note:** the references use 5-year non-exclusive terms, and a 30% writer's share for exclusive.
Soundfuel's defaults are 10 years, and 50% for all tiers. Exclusive plans are now created with unlimited masters and
Content ID allowed, to match 04.

## How the website uses these files

- `src/lib/legal-documents.ts` reads these files at build time, resolves `[[PLACEHOLDERS]]` from `src/lib/legal-config.ts`,
  and hides drafting notes: blockquotes at the top, `*[Counsel: …]*`, `*[Product: …]*` and `*[For comparison: …]*`
  notes, and "Notes for review" sections. Placeholders without a configured value show as "to be confirmed".
- Fill in company details in `src/lib/legal-config.ts` (or the matching environment variables) as soon as they are known.
- The licence templates (04, 05) are shown with their `{{fields}}` described in words. The text a buyer actually
  receives is generated per order by `src/lib/contracts.ts`, which mirrors these templates; keep the two in step.

## Documents

| # | File | Who accepts it | Where in the product |
| --- | --- | --- | --- |
| 01 | `01-terms-of-service.md` | Everyone | Sign-up (checkbox), footer link |
| 02 | `02-producer-agreement.md` | Producers | Producer application and before first sale at /seller-setup (explicit acceptance; record version and timestamp) |
| 03 | `03-fees-and-payouts-schedule.md` | Producers | Part of 02; linked from the creator studio |
| 04 | `04-beat-licence-agreement.md` | Buyer and producer, per purchase | Checkout for beats; rendered per order with a content hash (`src/lib/contracts.ts`) |
| 05 | `05-sound-pack-licence-agreement.md` | Buyer and producer, per purchase | Prepared-agreement checkout for sound packs, generated and stored per order |
| 06 | `06-preview-licence.md` | Anyone who streams or downloads a preview | Listing page footnote; preview player |
| 07 | `07-acceptable-use-and-content-policy.md` | Everyone (part of 01) | Footer link; upload form |
| 08 | `08-copyright-and-takedown-policy.md` | Everyone (part of 01) | `/copyright` page; report button |
| 09 | `09-ai-and-sample-disclosure-policy.md` | Producers (part of 02) | Upload form help text |
| 10 | `10-privacy-policy.md` | Everyone | Sign-up notice, footer link |
| 11 | `11-cookie-policy.md` | Everyone | Footer link (banner only if non-essential cookies are added) |
| 12 | `12-refund-and-cancellation-policy.md` | Buyers (part of 01) | Checkout, `/refund-policy` |
| 13 | `13-digital-delivery-policy.md` | Buyers (part of 01) | Checkout, `/delivery-policy` (payment gateways usually require it) |
| 14 | `14-grievance-redressal-policy.md` | Everyone | Footer link; required details for e-commerce and intermediary rules |

Order of precedence (stated in 01): a signed or accepted licence agreement (04/05) governs the use of the licensed work;
the Producer Agreement (02) governs the producer–Soundfuel relationship; these Terms govern everything else.

## Placeholders to fill in

Every placeholder is written as `[[…]]` so it can be searched for. Main ones:

| Placeholder | Meaning |
| --- | --- |
| `[[OPERATOR IDENTITY]]`, `[[OPERATOR NAME]]`, `[[OPERATOR TYPE]]` | Built from `LEGAL_OPERATOR_TYPE` (individual, proprietorship or company), `LEGAL_OPERATOR_NAME`, `LEGAL_COMPANY_CIN` and `LEGAL_REGISTERED_ADDRESS` |
| `[[COMPANY LEGAL NAME]]`, `[[CIN]]`, `[[REGISTERED ADDRESS]]` | The operator's legal name (alias of `[[OPERATOR NAME]]`), CIN (companies only) and address |
| `[[CONTACT PHONE]]`, `[[HOURS]]` | Support phone and hours (`LEGAL_CONTACT_PHONE`, `LEGAL_SUPPORT_HOURS`) |
| `[[VERSION]]`, `[[EFFECTIVE DATE]]` | Draft until `LEGAL_EFFECTIVE_DATE` is set; then the site drops the draft notice |
| `[[GSTIN]]` | Operator's GST registration |
| `[[SUPPORT EMAIL]]`, `[[LEGAL EMAIL]]`, `[[PRIVACY EMAIL]]` | Contact addresses (can be the same mailbox) |
| `[[GRIEVANCE OFFICER NAME]]`, `[[GRIEVANCE OFFICER EMAIL]]`, `[[GRIEVANCE OFFICER PHONE]]` | Required by the e-commerce, intermediary and data-protection rules |
| `[[CITY]]` | Seat of arbitration and courts |
| `[[EFFECTIVE DATE]]`, `[[VERSION]]` | Set when published; the app should store the accepted version |
| `[[DOMAIN]]` | Production website address |
| `[[REVIEW WINDOW DAYS]]` | Buyer review period before payouts are released (draft assumes 14) |
| `[[MINIMUM PAYOUT INR]]`, `[[PAYOUT PROVIDER]]`, payout frequency | Payout mechanics (03) |
| `[[MAX HOLD DAYS]]`, `[[RISK HOLD DAYS]]` | Limits on payout holds (02, 03) |
| `[[NOTICE DAYS]]` | Notice before changes take effect (01: 15 suggested; 02: 30 suggested) |
| `[[LIABILITY FLOOR]]` | Minimum liability cap in 01 |
| `[[EXCERPT SECONDS]]` | Length of promotional excerpts Soundfuel may use (02) |
| `[[PAYMENT PROVIDER]]`, `[[HOSTING PROVIDER]]`, `[[AWS REGION]]`, `[[COUNTRY/REGION]]`, `[[OTHER PROCESSORS]]` | Processors named in the Privacy Policy |
| `[[COUNTER-NOTICE DAYS]]`, `[[36 hours]]` | Copyright process timings to confirm (08) |
| `[[ESCALATION CONTACT]]`, `[[HOURS]]` | Grievance escalation and support hours (14) |
| Bracketed values such as `[[e.g. 180 days]]`, `[[N]]` | Retention periods and limits still to decide (10, 13) |

Commercial figures already in the codebase and used in the drafts: platform commission **15% of the licence price,
with no cap** (`PLATFORM_COMMISSION_BPS`). Change 03 if this changes.

## Product facts the drafts rely on

- Sign-in is with Google; there are listener, producer and admin roles; anyone 18+ can buy.
- Producers apply once with a portfolio link; after approval their uploads are published immediately without per-listing review. Admins can feature, limit to storefront, unpublish, hold or restrict a listing for rights reasons, with a recorded reason. Suspending a producer hides all their listings.
- Each listing carries a rights declaration, private sample/source notes and an AI disclosure (none / assisted). Substantially AI-generated audio is not accepted.
- Beat licence tiers are Basic, Premium and Exclusive, each with: files (MP3/WAV/stems), term, territory, master-recording limit, stream and video limits, commercial use, live performance, YouTube monetisation, Content ID, producer publishing share, and a template version.
- An exclusive purchase reserves the beat during checkout, then marks it sold and withdraws it; earlier non-exclusive licences continue.
- Sound pack plans have: price, territory, commercial use, redistribution allowed, Content ID allowed.
- Files unlock only after payment is captured. Downloads use short-lived signed links. Each order's licence text is stored with a SHA-256 hash.
- New orders use ordinary Cashfree PG with manual producer transfers (no Easy Split for this individual account); see docs/MANUAL_PAYOUT_LAUNCH.md. Public payments remain gated behind `PAYMENTS_ENABLED` / `COMMERCE_LAUNCH_APPROVED`.
- An internal completeness score affects ranking only and is not shown to producers or the public.

If any of these change, update the matching documents.

## Questions for counsel

1. **Entity and role:** is Soundfuel an intermediary (IT Act s.79) or does it act as the seller's agent for payments, and does the payments wording in 01/02/03 match the arrangement Cashfree approved in writing (ordinary Payment Gateway; buyer payments settle to the operator's approved settlement account; producers are paid manually, 85% less lawful deductions; Easy Split is unavailable to individuals)? Confirm that collecting on producers' behalf and paying them out manually needs no further payment-aggregator, escrow or nodal-account arrangement, and how long proceeds may be held.
2. **Consumer Protection (E-Commerce) Rules 2020:** marketplace disclosures (seller details on listings, grievance officer, refund terms, no manipulated ranking). Is the ranking disclosure in 01 sufficient?
3. **IT (Intermediary Guidelines and Digital Media Ethics Code) Rules 2021:** prohibited-content list (07), grievance timelines (14), takedown on orders.
4. **Copyright Rules 2013, Rule 75:** confirm the notice, disable and 21-day court-order process in 08 and how it interacts with the intermediary safe harbour.
5. **DPDP Act 2023 and DPDP Rules 2025:** which obligations are in force on the launch date; notice and consent wording, retention periods, breach notification, the grievance response period, cross-border transfer (AWS region).
6. **Minors:** the drafts require 18+ for everyone. If producers under 18 are wanted, how should guardian consent be structured given the Indian Contract Act?
7. **Tax:** GST on commission and on licence sales, GST TCS (CGST Act s.52) and income-tax TDS (s.194-O) on producer payouts, invoicing, and whether producers below the GST threshold need special handling.
8. **Licences:**
   - Is a non-exclusive licence with a fixed term enforceable as drafted, and what happens to releases when the term ends? The draft says existing releases may stay up but no new exploitation.
   - Is the publishing-share mechanism (the producer keeps a share of the new composition) acceptable under Indian copyright and IPRS practice?
   - Is electronic acceptance plus a content hash sufficient evidence?
9. **Liability cap and arbitration:** are the cap and arbitration clauses enforceable against consumers, and are statutory consumer remedies preserved?
10. **Refunds:** is the review-window model compatible with consumer law for digital goods delivered immediately?
11. **AI policy and sample rules:** any additional disclosure duties?
12. **Account suspension:** are the fund holds and set-off rights in 02 proportionate?

## Product work needed before these can be accepted

Done in the manual-payout release (`docs/MANUAL_PAYOUT_LAUNCH.md`): acceptance of the current bundle is recorded for
buyers (01) and producers (02/03, via `/seller-setup`); beat and sound-pack checkout both show 04/05 and store the
rendered agreement with its hash; listings show the seller/licensor's name, address, email and phone; grievance details
appear on the contact page.

Still open:
- Privacy-notice consent is recorded only as part of the terms bundle; confirm with counsel whether DPDP needs a separate
  consent record.
- Collect the producer's copyright-society/IPI number (optional) so it can appear in the writer's-share table.
- A "Report this listing" control linked to 08 (today reports go through support or the grievance route).
