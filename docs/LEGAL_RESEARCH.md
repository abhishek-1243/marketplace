# Legal research: Beat22 terms vs Soundfuel

Research notes for drafting Soundfuel's own legal documents. This is **not legal advice** and **not text to copy**:
Beat22's documents are their copyrighted work. Everything below is a summary in our own words of how a comparable
Indian marketplace handles each topic, followed by what Soundfuel has today and what it still needs. All drafts that
come out of this must be reviewed by an Indian lawyer before payments go live. Items marked **(verify)** are legal
points to confirm with that lawyer.

Researched 24 November 2026. Sources (all public):

- Beat22 Terms & Conditions, effective 1 Nov 2025 — `https://beat22.com/terms-conditions` (operator: Ill People Productions Pvt Ltd)
- Beat22 Privacy Policy — `https://beat22.com/privacy-policy`
- Licensing overview — `https://beat22.com/lic-blog`
- Help centre (`https://help.beat22.com`): seller setup, Aadhaar verification, uploading beats, uploading sound kits, publishing vs master rights for sound kit creators, free downloads, licence generation, exclusive sales, negotiation
- Blog: 14-day review/payout system (3 Nov 2025), exclusive vs non-exclusive licensing (2 Jul 2025)

Beat22 does not publish its per-sale licence agreement; it is generated after purchase. Its licence terms below are
reconstructed from the help centre and licensing pages. It also has no separate public refund policy page.

## 1. How Beat22 structures its legal documents

| Document | Purpose |
| --- | --- |
| Terms & Conditions | One document for everyone ("Seller Artist" and "Buyer Artist"), covering accounts, fees, payments, content, liability and disputes |
| "Additional Terms" | Anything shown at a specific point (licence agreement at checkout, subscription terms, payment-processor terms). Additional Terms win if they conflict with the T&C |
| Licence Agreement | Auto-generated after each sale between the seller and the buyer, emailed and kept in both dashboards. Beat22 is not a party |
| Privacy Policy | Written to the DPDP Act model (rights, duties, consent manager, grievance) plus cookies, ads, retention, KYC |
| Help centre | Operational rules that act like policy: upload rules, sound-kit rules, sample disclosure, payout timing, archive policy |

**Takeaway for Soundfuel:** the same layering works. Platform Terms for everyone, Producer (Seller) Terms accepted
during onboarding, a Beat Licence and a Sound Pack Licence shown before checkout, plus Privacy, Refund, Copyright and
Delivery policies. Soundfuel already has most of this skeleton; the gaps are depth and the Producer Terms.

## 2. Topic-by-topic comparison

### Accounts, eligibility and producer onboarding

| Topic | Beat22 (summary) | Soundfuel today | Recommendation |
| --- | --- | --- | --- |
| Age | 18+ for the service; minors may sell only with a guardian's Aadhaar verification as well as their own | "Use the service only if you can enter a binding agreement" | State 18+ explicitly; decide whether minors can sell (a contract with a minor is void in India under the Contract Act **(verify)**) and, if so, require guardian consent |
| Account types | Separate buyer and seller accounts, or a dual account | One Google account; role LISTENER/PRODUCER/ADMIN | Fine. Say a producer can also buy |
| Seller onboarding | Email OTP → "I want to sell" → work links (project, Instagram/YouTube) → approval in about 1–3 hours → settings: mobile OTP, Aadhaar via DigiLocker, studio name/handle, billing address, bank details (name must match PAN/bank) → submit profile for approval | Google sign-in, apply with portfolio link, one-time admin approval, legal name before selling | Add to Producer Terms: what is checked at approval, that approval can be revoked, and that payouts require verified identity and bank details |
| Identity / KYC | Aadhaar via DigiLocker for all sellers; presented as KYC and anti-money-laundering screening | Not implemented | Needed before payouts. Prefer PAN plus bank-account verification through the payment provider (Cashfree Easy Split vendor KYC) over storing Aadhaar. Aadhaar may only be collected in permitted ways and never stored raw **(verify)** |
| Account security | User responsible for credentials and for losses before reporting compromise | Not covered beyond "keep your Google account secure" | Add a short clause plus a support contact for compromised accounts |
| Funds on suspended accounts | Platform may hold balances indefinitely and may decide not to pay out at all | Not covered | Include holds for investigations, but with a defined review period and payment of undisputed amounts. An indefinite, unilateral forfeiture is a consumer-law and fairness risk **(verify)** |

### Fees, payments, holds and payouts

| Topic | Beat22 (summary) | Soundfuel today | Recommendation |
| --- | --- | --- | --- |
| Seller plans | Free tier with commission, or a subscription with no commission | Not decided | Decide the model; state the commission/fee on the pricing page and in Producer Terms |
| Buyer fee | "Platform fee" added at checkout (may be refundable per refund policy) | Not decided | Show any buyer fee before payment, inclusive of GST |
| Seller fee | "Gateway fee" deducted before payout, non-refundable | Not decided | If used, show it in the payout statement |
| Role of the platform in payments | Platform is the payee's agent and merchant of record; a payment to the platform counts as payment to the seller; the platform is not a bank | Not covered | Needed. Wording must match how Cashfree is configured (Payment Gateway with Easy Split vendors) **(verify)** |
| Failed transactions | If files unlock without payment, the buyer must still pay; failed debits are taken up with the bank/processor | Not covered | Short clause; Soundfuel already only unlocks after captured payment |
| Payout timing | Bank transfer (Indian accounts), 3–5 business days; since Nov 2025, each order's payout is held for a 14-day buyer review window, then auto-released to the wallet | Not covered | Adopt a review window (7–14 days) before payout. It doubles as refund and dispute protection |
| Risk holds | Standard hold "up to 180 days"; discretionary reserve account; no interest and no rights in reserved funds | Not covered | Keep a reserve/hold clause for fraud and chargebacks, with a maximum and a reason given |
| Taxes | Payouts after GST and other taxes | Not covered | Marketplace operators have GST TCS (section 52 CGST Act) and income-tax TDS (section 194-O) obligations on seller payouts **(verify)**. Collect PAN/GSTIN accordingly |
| Price changes | Can change fees immediately by email/platform notice; different users may get different pricing | Not covered | Give advance notice for fee increases to producers |

### Orders, refunds and delivery

| Topic | Beat22 (summary) | Soundfuel today | Recommendation |
| --- | --- | --- | --- |
| Contract formation | An order is an offer; the contract forms on confirmation/delivery; the platform may decline or part-fill orders | Not covered | Add a short order-acceptance clause |
| Refund policy | T&C say no refunds except at the platform's discretion. In practice a 14-day review window lets buyers report corrupted/inaccessible files, wrong labels or a copyright/sample problem; claims are verified and the seller may bear the refund plus gateway fees | Refund policy covers duplicates, non-delivery, wrong file and removed-for-infringement; otherwise final | Soundfuel's policy is already fairer. Add an explicit review window (for example 14 days), say who bears the refund when the producer is at fault, and add a repeat-offender consequence |
| Delivery | Files plus the licence available in the dashboard right after payment; the tagged preview MP3 is what is streamed | Delivery policy covers dashboard access and support | Fine. Add the download-link expiry and re-download policy |

### Licences: beats

Beat22's tiers (from help and licensing pages):

| Tier | What the buyer gets |
| --- | --- |
| Free download (optional, seller-enabled) | Tagged MP3, **non-commercial**: write, record demos, share with team. No public release, monetization, videos, ads, live performance, tag removal or ownership claims |
| WAV (non-exclusive, "unlimited") | 44.1 kHz stereo WAV; no stream or download caps; seller sets a publishing share, a number of master recordings and a licence term (1–99 years) that must be renewed |
| WAV + Stems (non-exclusive) | As above plus stems |
| Exclusive | One buyer only; licence period lifetime; seller sets the publishing share; beat is removed from the store after sale; buyer can negotiate (up to three rounds; 24 hours to pay once agreed) |

Rules around the tiers:

- The licence is between seller and buyer; the platform generates it automatically and is not a party.
- Previously sold non-exclusive licences survive a later exclusive sale; the exclusive buyer should be told.
- A beat sold non-exclusively cannot be deleted by the seller (buyers' licences point to it); an exclusively sold beat is removed.
- Sellers cannot replace cover art or delivery files after upload without asking support.
- Uses outside the licence are a breach and an infringement.

| Topic | Soundfuel today | Recommendation |
| --- | --- | --- |
| Tiers | Basic / Premium / Exclusive with MP3/WAV/stems flags | Map: Basic ≈ WAV, Premium ≈ WAV + stems. Consider a **free tagged preview licence** (non-commercial) since previews can be downloaded or recorded |
| Rights fields | `termMonths`, `territory`, `masterRecordingLimit`, `streamingLimit`, `videoLimit`, `commercialUse`, `livePerformance`, `youtubeMonetization`, `contentIdAllowed`, `producerPublishingPct`, `isExclusive`, `templateVersion` | Already richer than Beat22 (Content ID, video and stream limits). Keep |
| Agreement text | `src/lib/contracts.ts` renders a 10-clause beat licence with a SHA-256 hash | Add: governing law and disputes, credit format for streaming metadata, what happens when the licence term ends (existing releases stay up? **decide**), renewal, sample-clearance responsibility when a sample is disclosed as uncleared, and Content ID whitelisting duties |
| Exclusive sale effects | Terms and licence say earlier licences survive | Add: the listing is withdrawn automatically after an exclusive sale, and the producer may not re-sell the beat elsewhere |
| Deleting sold beats | Not covered | Producer Terms: a beat with active licences can be unpublished but its licence records and files are kept for buyers |
| Negotiated exclusives | Not supported | Optional feature; if added, the negotiated terms must be captured in the licence snapshot |

### Licences: sound packs / sound kits

Beat22's sound-kit rules (help centre):

- 100% original content only: no loops from Splice, Cymatics, Looperman or other kits, no royalty-free packs the seller didn't make, no film/YouTube/commercial music clips. Violations lead to removal, and for copyrighted material, permanent account removal.
- Buyers get **non-exclusive, royalty-free** use by default unless the seller states otherwise; sellers may also sell the kit elsewhere.
- If a loop is used in a major/label release, the seller may negotiate a publishing (or master) split directly with the buyer. An optional opt-in "dynamic split": up to 25% publishing for full use, 12.5% for partial use, when the track passes 1 million streams and the buyer is a platform user.
- Their guidance on rights: sample makers usually earn **publishing**, not **master** rights, unless agreed in writing.
- Kits may be archived for poor quality, copyrighted content, bad artwork or wrong structure; buyers who already downloaded keep access.
- Strict file naming, folder structure and stems conventions; collaborators must approve, and splits are handled outside the platform.

| Topic | Soundfuel today | Recommendation |
| --- | --- | --- |
| Pack licence fields | `SoundPackLicensePlan`: price, territory, `commercialUse`, `redistributionAllowed`, `contentIdAllowed` | Good basis |
| Pack licence text | **Missing**: `renderAgreement` only handles beats | **Required before selling packs.** Write a Sound Pack Licence: royalty-free use inside new works, no resale or redistribution of the sounds as samples (alone or in another pack), Content ID registration of the raw sounds prohibited, whether any publishing split applies, and credit |
| Originality rules | Terms require original recordings and performer permissions; AI-generated audio not accepted | Add the explicit "no third-party loops or kits" rule and the archive/removal consequences to the Producer Terms |
| Collaborators | Not covered | Producer warrants collaborators consented; splits are the producer's responsibility unless Soundfuel adds split payouts |

### Copyright, samples and takedowns

| Topic | Beat22 (summary) | Soundfuel today | Recommendation |
| --- | --- | --- | --- |
| Seller warranties | Seller has all rights; content (including samples) infringes no one; claims go seller ↔ buyer, never against the platform | Producer promises clause; licence warranties | Keep; add an indemnity from producers for rights claims |
| Sample disclosure | Upload form: sample used? royalty-free or royalty-bearing, cleared yes/no, sample owner's name and link, shown to buyers before purchase | Listing has `rightsEvidence` and private sample notes; rights declaration required | Consider showing buyers a public "contains a sample: cleared / not cleared, owner" line, as Beat22 does; keep evidence private |
| Monitoring | Daily automated and manual review; may reject flagged uploads or ask for proof | Producer approval once, then no per-listing review; admin moderation after the fact | Say this plainly in the Terms (already partly there). Consider audio fingerprinting before payments |
| Takedown process | Objectionable-content reporting to the support email; review and removal "within a reasonable time" | Copyright page: notice → possible temporary unpublish → evidence request → counter-notice | Align with Indian law: intermediary takedown under the IT Rules 2021 and copyright notice handling under Copyright Rules 2013, Rule 75 (disable access for 21 days pending a court order) **(verify timelines)**. Add a repeat-infringer policy and what happens to existing buyers' licences after a verified takedown (refund route) |
| Platform IP and scraping | Platform content is the operator's; no scraping, data mining or databases of listings/prices | Acceptable use says no scraping | Fine |

### User content, conduct and moderation

Beat22 grants itself a broad perpetual licence over user content other than the beats themselves (comments, images,
profile material). It lists prohibited content, including India-specific categories (threats to sovereignty or public
order, content harmful to minors), and reserves the right to remove anything.

**Soundfuel today:** acceptable use and enforcement clauses exist. **Add:**

- a **limited** licence from producers to Soundfuel to host, stream previews, display artwork and use listing excerpts to promote the marketplace (needed for the homepage, rails and social posts), ending when the listing is removed, except for existing licences and archived records;
- the IT Rules prohibited-content categories (required for intermediaries) **(verify)**;
- a report/flag route for every listing.

### Liability, indemnity and disputes

| Topic | Beat22 (summary) | Soundfuel today | Recommendation |
| --- | --- | --- | --- |
| Indemnity | Users indemnify the platform for breaches, content, law violations and fraud; also for fees, chargebacks and taxes | Not covered | Add a mutual-style indemnity (users for their content and breaches; producers for rights claims) |
| Warranties / liability | Service "as is"; broad exclusion of all damages | Not covered | Add a disclaimer and a **cap** (for example fees paid in the last 12 months); Indian consumer law limits pure exclusions **(verify)** |
| Changes to terms | Effective immediately on posting, no notice required | Not covered | Give notice (email plus banner) for material changes, effective after a stated period; apply new terms only to new purchases |
| Governing law and disputes | Indian law; courts at Gurugram; arbitration under the Arbitration and Conciliation Act 1996 by a sole arbitrator (DIAC rules if not agreed), seat Gurugram, English; 30 days of good-faith talks first, arbitration after 60; IP claims excluded; costs shared; claims barred after 1 year | Not covered | Choose a seat (city where the company is registered), add a notice-and-negotiate step before arbitration, and keep consumers' statutory rights (consumer commissions) intact **(verify)** |
| Boilerplate | Force majeure, severability, waiver, no partnership/agency, headings, English language, electronic record under the IT Act 2000 | Not covered | Add these; Soundfuel already records licence acceptance with a content hash, which supports the electronic-record clause |

### Privacy

| Topic | Beat22 (summary) | Soundfuel today | Recommendation |
| --- | --- | --- | --- |
| Legal basis | Written to the DPDP Act model: rights to information, correction, erasure, grievance, nomination; user duties (no false complaints, authentic information); consent withdrawal | Short policy: what, why, providers, visibility, retention, security | Rewrite to the Digital Personal Data Protection Act 2023 and its 2025 Rules **(verify which provisions are in force)**: notice, purpose, consent, rights, grievance contact, how to withdraw consent |
| Retention | Account data while active; transactions up to 7 years (tax/accounting); usage data up to 2 years; deletion or anonymization after account deletion | "As needed" | State concrete periods, including licence agreements (kept for the licence term plus the limitation period) |
| Payments | Card data never stored (PCI-DSS processors); payout bank/UPI details stored only for disbursement | Card data not stored | Add payout data handling once payouts exist |
| KYC | Aadhaar verification for all sellers, with suspicious profiles flagged | None | Describe whatever KYC is chosen, its retention and its legal basis |
| Cookies / ads | Cookies and pixels for advertising its own services on Spotify, Meta, Google and X; no sale of data | None mentioned | Add a cookie section; Soundfuel currently uses only essential cookies (session) **(confirm before adding analytics)** |
| Storage location | India or compliant jurisdictions (AWS) | AWS mentioned | Name the region and cross-border transfers |
| Children | Section present | None | Add (service is 18+) |

## 3. India-specific requirements to confirm with a lawyer

These come from Indian law rather than from Beat22, but any Indian marketplace needs them **(verify all)**:

1. **Consumer Protection (E-Commerce) Rules 2020:** display the legal entity name, registered address, customer-care contact and a **grievance officer** (name, contact, acknowledgment and resolution timelines); seller details visible to buyers; clear refund, return and cancellation terms; no manipulated rankings or fake reviews.
2. **IT Act 2000 and IT (Intermediary Guidelines) Rules 2021:** intermediary due diligence: published rules for users, prohibited-content list, grievance officer, complaint acknowledgment and resolution within prescribed timelines, and takedown on government or court orders.
3. **Copyright Act 1957 / Copyright Rules 2013:** notice-based disabling of infringing content and the period for the complainant to produce a court order.
4. **DPDP Act 2023 (with Rules notified in 2025):** privacy notice, consent, data-principal rights, grievance redressal, breach notification, children's data.
5. **Tax:** GST registration and TCS for the marketplace operator, TDS on payouts, invoices for buyer fees.
6. **Payments:** the RBI payment-aggregator framework; Soundfuel should hold no customer funds itself and should use the provider's marketplace/escrow product.

## 4. What Soundfuel needs, in priority order

**Before taking payments:**

1. **Producer (Seller) Terms**, accepted at approval:
   - rights warranties and indemnity;
   - originality and sample-disclosure rules, including the no-third-party-loops rule for packs;
   - the limited promotional licence to Soundfuel;
   - fees and commission, payout timing and review window, holds and reserves;
   - KYC and tax details;
   - what happens to sold listings;
   - collaborators and splits;
   - suspension and appeals.
2. **Sound Pack Licence** text and renderer (the beat licence exists; packs have none).
3. **Expanded Terms of Service:**
   - legal entity and address, eligibility (18+);
   - order acceptance, fees and GST, payment agency wording;
   - disclaimers and liability cap, indemnity;
   - notice of changes;
   - governing law and dispute resolution;
   - grievance officer, IT Rules prohibited content;
   - boilerplate.
4. **Refund Policy:** an explicit review window, how producer-fault refunds are funded, timelines.
5. **Privacy Policy** rewritten to the DPDP Act with retention periods, a grievance contact, payout/KYC data handling and cookies.
6. **Copyright policy:** align with the Indian notice process, repeat-infringer policy, consequences for existing buyers.

**Product changes implied by the above:**

- Show checkboxes at producer approval (Producer Terms) and at checkout (licence plus Terms plus Refund Policy), and keep the accepted versions. Licence snapshots and content hashes already exist.
- A public sample line on listings (cleared or not cleared, owner).
- An automatic withdrawal of a listing after an exclusive sale (check current behaviour).
- An optional free, tagged, non-commercial download licence.
- A payout review window and hold logic once payouts are built.

**Clauses worth *not* copying from Beat22:** changes effective without notice, indefinite withholding or forfeiture of
seller balances, "no refunds except at our discretion" (conflicts with Soundfuel's fairer policy and with consumer
rules), and making buyers liable to pay when a platform glitch released files without payment. These favour the
platform heavily and add legal and trust risk.
