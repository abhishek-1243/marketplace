# Final MVP: Soundfuel catalog preview

## Positioning and boundaries

Premium discovery for original Indian beats and sounds: regional instruments, contemporary production and credible creators. Begin with a curated founding cohort rather than open, unlimited uploads. The MVP validates catalog supply, listening and saving intent; it cannot validate paid conversion or profitability while commerce is disabled.

Prices start at ₹499. The commercial terms are decided and published on `/pricing`: no buyer fee, and a 15% commission on each sale with no cap (`PLATFORM_COMMISSION_BPS`), paid out through Cashfree Easy Split. Cashfree beat checkout is built; it runs in sandbox for listed test accounts, and public purchases open only when both launch switches are set. Until then nothing is charged, and listing pages and `/pricing` say purchases are not open. Direct-versus-marketplace attribution, paid plans, sponsored inventory and sound-pack purchases are not implemented.

## MVP structure

| Area | Included now |
| --- | --- |
| Discovery | Home/editor's picks, separate beat and original-pack views, search, genre filtering, recommended/newest/price sorting and pagination |
| Listening | MP3 previews, persistent player, public listing details and producer storefronts |
| Artist | Google account, profile, saved sounds and producer follows |
| Producer | Portfolio application, approval once, profile, 100-listing limit, private file upload, metadata edits and feedback |
| Trust | Rights warranty timestamp, sample/AI declarations, private clearance notes, restriction and appeal via support |
| Operations | Producer approval/suspension, post-publication moderation, internal readiness score for ranking and audit records |
| Payments | Beat checkout through Cashfree; public checkout off until launch; sandbox only for listed test accounts; the Cashfree script loads only on the checkout page |
| Policies | Contact, terms, privacy, copyright, delivery and refund pages; preview status disclosed |

Not in MVP: messaging, paid ads, shadowbanning, subscriptions, affiliate/referral payouts, automated rights clearance, AI/stolen-beat detection, music distribution, collaboration projects, custom domains, recommendations based on user tracking, and commercial sound-pack licensing.

## Producer and publication workflow

1. Google sign-in → onboarding with legal name, portfolio URL and terms acceptance. An existing artist can apply at `/apply`.
2. Admin examines portfolio and credibility; sets `APPLIED`, `APPROVED` or `SUSPENDED`. Only approved producers upload. Suspension immediately excludes that producer's listings from public catalog/preview queries.
3. Producer uploads an MP3 preview plus MP3 beat master or original-recordings ZIP. Optional WAV/stems unlock indicative beat tiers. Region, instruments, description, tags and rights declarations describe the product. Files are private, owner-prefixed and validated for declared size/type/encryption. Uploads are not antivirus scanned or acoustically analyzed.
4. Valid, declared non-generated work from an approved producer publishes immediately to the storefront and the marketplace; there is no per-upload approval. Sampled beats must include private source/permission notes. Sound packs cannot redistribute third-party samples, even if a song-use licence exists. AI assistance is disclosed; substantially AI-generated work is rejected by declaration, not detected automatically.
5. The internal readiness score ranks marketplace results; it never blocks publication. Admins moderate after the fact: feature standout work, keep a listing storefront-only, or unpublish/restrict it, always recording a reason. Declared ownership is not legal clearance or an authenticity guarantee.
6. Producer sees publication/discovery status, specific improvement suggestions and moderation feedback—not a hidden numerical score. Support handles appeals. Edits keep the listing live and do not lift rights restrictions. File replacement, pricing and declaration corrections require support in this MVP.

Moderation is reactive: review reported, sampled and featured-candidate material rather than queueing every upload. Restricted content cannot pay to regain visibility; paid promotion does not exist in this release.

## Internal readiness score

| Check | Points |
| --- | ---: |
| Listening preview | 25 |
| WAV beat master or pack ZIP | 25 |
| Artwork | 10 |
| Description at least 80 characters | 10 |
| At least three tags | 10 |
| Region and instruments | 10 |
| Beat BPM/key or pack sample count | 10 |

Version: `readiness-v1`. This score measures listing completeness only. It cannot determine sound quality, sample clearance, theft or AI generation. It only orders results: recommended ordering uses discovery tier (Featured first), readiness, recency and stable ID—not paid boosts or play counts. Trending sections rank by listens from signed-in accounts only (`memberPlays`). Guest listens count toward the displayed play number and the "Most played" sort, but not Trending, because they are cheap to fake. A listen counts after 10 seconds of playback. Listings an admin sets to storefront-only are accessible by direct listing/storefront URL but not marketplace search.

## Technical structure

- Next.js App Router + React + Tailwind; dark neutral surfaces, amber accents, restrained cards and mobile-first controls.
- PostgreSQL/Prisma: `User` producer status, `Beat` catalog kind/rights/discovery/readiness, `BeatAsset`, indicative `LicensePlan`, saves/follows and audit records. Existing commerce models remain dormant.
- Server-only auth, environment, AWS, email and payment modules. Public catalog queries use explicit field allowlists; scores, clearance notes, emails, payout IDs and master object keys do not go to catalog clients.
- Private S3 files and expiring preview URLs; conditional signed PUTs prevent overwriting existing objects. Profile/cover CDN is a separate public prefix.
- Public payments require both `PAYMENTS_ENABLED` and `COMMERCE_LAUNCH_APPROVED`; both default false. Sandbox checkout (`CASHFREE_SANDBOX_CHECKOUT`) is limited to `CASHFREE_SANDBOX_TESTERS`. With commerce off, payment POST endpoints return `503 / PAYMENTS_DISABLED` before mutations. Existing paid entitlements retain access; no pack download entitlement is exposed.
- An exclusive sale blocks new basic/premium licences while it is reserved or sold, and checkout and fulfilment serialise on the beat row. Names and titles are stored single-line so they cannot add lines to an agreement.
- Images: JPEG, PNG or WebP up to 5 MB and at most 6000 px a side / 16 megapixels. Profile and banner images must be on the media CDN.

Key routes: `/`, `/beats`, `/sound-packs`, `/beats/[listingId]`, `/sound-packs/[listingId]`, `/[username]`, `/apply`, `/onboarding`, `/library`, `/dashboard`, `/dashboard/upload`, `/dashboard/settings`, `/admin`, `/pricing`, `/legal/[slug]`, `/checkout/[listingId]`, `/checkout/complete`, `/og/*` (link-preview images). Relevant APIs: `/api/listings`, `/api/listings/[listingId]` (owner metadata), `/api/listings/[listingId]/preview`, `/api/listings/[listingId]/listens`, `/api/upload-sessions` (with `files`, `parts`, `complete` and `cover`), `/api/producer-application`, `/api/admin/users/[userId]/producer-status`, `/api/admin/listings/[listingId]`, `/api/checkout`, `/api/payments/verify`, `/api/webhooks/cashfree`, `/api/orders/[orderId]/agreement` and `/download/[assetType]`, `/api/admin/orders/[orderId]/refund`, `/api/admin/users/[userId]/payout-account`, `/api/health`, `/api/ready`. The developer handbook's API reference has access rules for each.

## Migration and launch checklist

- Back up data and apply both committed migrations in order using `prisma migrate deploy`; never `db push` a production database. If an existing database predates migration tracking, baseline it deliberately before deployment—do not reset it.
- Existing producers become `APPLIED`; existing listings become `REVIEW_REQUIRED`/storefront-only. This is a deliberate visibility change, not data deletion. Admin must approve and review valid existing inventory; migrate missing region/instrument metadata through the producer editor.
- Bootstrap admin with a real Google email. Test new artist onboarding and producer application with separate accounts.
- Check that pending/suspended creators cannot upload and their restricted catalog is not public.
- Upload a beat and a pack using configured S3 CORS, verify preview playback and ensure no master/ZIP is reachable publicly. Test wrong types, oversized uploads and reused PUT URLs. Listen to real previews; check pack manifests and permissions operationally.
- Confirm new listings (original and sampled) appear in search/home immediately, ranked by readiness; metadata edits keep them live; admin storefront-only/unpublish/restrict decisions take effect; suspended producers disappear from discovery.
- Confirm numeric scores, evidence and private asset keys are absent from public HTML/API responses. Test saved sounds, follows, filters, pagination and mobile player.
- Confirm checkout POST, payment verification, webhook POST and payout configuration all return 503 while disabled; adding keys alone must not change this. Verify no Cashfree network/script requests occur outside the checkout page, and that listing pages and `/pricing` say purchases are not open.
- In sandbox, run `scripts/test-payments.ts`, including simultaneous exclusive buyers and a basic licence bought during an exclusive reservation (refused at checkout; refunded if paid).
- Verify HTTPS callback, support inbox, policies, S3 restrictions, host secrets, managed rate limits, backups and logs. No real service connections are provisioned by the code changes.
- Review rights handling and policies with counsel. This catalog does not provide automatic legal certification.

## Before enabling revenue

Built and tested in sandbox: verified capture/amount/currency checks, entitlements, exclusive-sale races (including non-exclusive sales during a reservation), webhook retries and deduplication, full refunds and split reversals, and settlement webhooks. Still open before the public switches are set: counsel-approved beat and pack contracts, producer commercial acceptance, production Easy Split activation and vendor KYC, GST invoices, partial refunds and disputes, a reconciliation job for orders left pending, and actual bank-settlement reporting (handbook section 18, "Before going live").
