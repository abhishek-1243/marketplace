# Soundfuel Developer Handbook

Payment update (2026-12-29): [Individual-account manual-payout launch](MANUAL_PAYOUT_LAUNCH.md) supersedes legacy Easy Split setup below. Both beats and packs have prepared-agreement checkout and manual producer proceeds; preserve historical split orders.

Soundfuel is a curated discovery platform for Indian beats and original sound packs. The current release lets artists listen, save sounds and follow creators, while approved producers publish to storefronts and editors select marketplace inventory. Listening, saving and following are open to everyone. Beat licence checkout through Cashfree is built (section 18) and can be tested in sandbox by listed accounts; public purchases open only when both launch switches are set. Paid advertising and subscriptions do not exist.

This handbook explains how to run, trace, change and deploy the application. Start with the architecture and publication rules before changing a route: a listing being published does not automatically mean it belongs in marketplace search. Preserve the payment gates and private media boundaries throughout development.

Repository: <https://github.com/abhishek-1243/marketplace>  
Companion documents: [setup and deployment](../README.md), [MVP scope and acceptance checklist](MVP.md).  
Updated: 23 December 2026.

## Contents

1. [Product scope](#1-product-scope)
2. [Architecture and request flow](#2-architecture-and-request-flow)
3. [Repository structure](#3-repository-structure)
4. [Pages and user interfaces](#4-pages-and-user-interfaces)
5. [Shared components and client state](#5-shared-components-and-client-state)
6. [Backend modules](#6-backend-modules)
7. [Data model](#7-data-model)
8. [Identity and producer onboarding](#8-identity-and-producer-onboarding)
9. [Uploading and publishing](#9-uploading-and-publishing)
10. [Discovery and readiness scoring](#10-discovery-and-readiness-scoring)
11. [Editing and administration](#11-editing-and-administration)
12. [API reference](#12-api-reference)
13. [Environment configuration](#13-environment-configuration)
14. [Local setup](#14-local-setup)
15. [Database migrations and administration](#15-database-migrations-and-administration)
16. [Railway deployment](#16-railway-deployment)
17. [Development and verification](#17-development-and-verification)
18. [Commerce architecture (Cashfree)](#18-commerce-architecture-cashfree)
19. [Security and operating boundaries](#19-security-and-operating-boundaries)
20. [Troubleshooting](#20-troubleshooting)
21. [Where to make common changes](#21-where-to-make-common-changes)
22. [Developer handover checklist](#22-developer-handover-checklist)

## 1 Product scope

### Working preview features

- Public home page, curated search, beat and sound-pack filters, regional and instrument text search, genre filtering, sorting and pagination.
- Listing detail pages, approved producer storefronts and a persistent in-app preview player.
- Google sign-in, profile onboarding, saved sounds and producer follows.
- Producer applications, admin approval or suspension, private audio uploads that publish immediately, metadata editing and moderation feedback.
- Sample and AI declarations, private rights evidence, post-publication moderation and internal completeness scoring for ranking.
- Contact and policy pages, database migrations, CI, Docker packaging and health probes.

### Deliberately outside this release

Messaging, subscription billing, paid promotion, referral payouts, direct-versus-marketplace sales attribution, distribution, custom domains, automatic copyright clearance and acoustic AI or stolen-beat detection are not implemented. Sound-pack purchases are not built yet.

Cashfree beat checkout is integrated behind two gates (section 18): listed test accounts can use it in sandbox, and the public can buy only in live mode. While purchases are closed, listing pages and `/pricing` say so; prices are the producer's whole-INR amounts, not charges or accepted licences. Existing paid entitlements remain readable.

## 2 Architecture and request flow

The application is a single Next.js project, not a separate frontend and backend deployment. Next.js serves React pages and API route handlers from the same service. PostgreSQL holds structured data; S3 holds media objects. There is no NestJS service, Redis instance, separate background worker or message queue in the repository; the only scheduled task, upload-session cleanup, runs inside the web service.

| Layer | Technology and purpose |
| --- | --- |
| Runtime | Node.js 22 for development, CI and Docker |
| Web framework | Next.js 15 App Router and React 19 |
| Language | TypeScript with strict checking and the `@/*` alias for `src/*` |
| Styling | Tailwind CSS 3, global CSS and Lucide icons |
| Authentication | NextAuth 4, Google OAuth and JWT sessions |
| Database | PostgreSQL, Prisma 5 schema, generated client and migrations |
| Input validation | Zod schemas in shared modules and route handlers |
| Playback state | Zustand in the browser |
| Media | AWS SDK, private S3 objects and expiring signed links |
| Artwork | S3 `profile/` objects served through configured CloudFront |
| Payment integrations | Cashfree Payment Gateway + Easy Split (sandbox-testable, public switches off); SES purchase email |

```text
Browser
  |-- page request --> Next.js server component --> Prisma --> PostgreSQL
  |<-- HTML and deliberately selected catalog fields ---------|
  |
  |-- authenticated mutation --> API handler --> validation and authorization
  |                                               |--> Prisma transaction
  |
  |-- open upload session --> API --> UploadSession (expires in 23 h)
  |-- PUT audio/parts directly to private S3 beats/staging/{session}/
  |-- publish(session) --> API --> claim --> S3 HEAD + copy to permanent keys --> database listing
  |
  |-- play preview --> preview API --> short-lived S3 GET redirect
```

Server pages often query Prisma directly. They do not all fetch `/api/listings`. When changing discovery behavior, use the shared catalog query helpers so home, search and APIs remain consistent.

Files without a `"use client"` directive in the App Router are normally server components. Interactive forms, navigation and playback use client components. Database access, AWS credentials and auth configuration must stay on the server. Sensitive integration modules use `import "server-only"` to prevent accidental client imports.

## 3 Repository structure

```text
marketplace/
  .github/workflows/ci.yml       Automated checks against disposable PostgreSQL
  .dockerignore                 Files excluded from Docker build context
  .env.example                  Variable names and safe setup placeholders
  .eslintrc.json                 Next.js lint configuration
  .gitignore                    Secrets, dependencies and generated output exclusions
  Dockerfile                    Multi-stage production image
  README.md                     Quick setup and deployment instructions
  package.json                  Dependencies and developer commands
  package-lock.json             Locked dependency graph and integrity hashes
  next.config.mjs               Standalone output and response headers
  tsconfig.json                 TypeScript compiler settings and source alias
  tailwind.config.ts            Tailwind source scanning and theme extension
  postcss.config.mjs            Tailwind and Autoprefixer integration
  docs/
    MVP.md                      Product boundaries and launch checklist
    DEVELOPER_HANDBOOK.md        This developer guide
  prisma/
    schema.prisma               Models, relationships, enums and indexes
    seed.ts                     Bootstrap an admin using an email address
    migrations/
      migration_lock.toml       Prisma migration provider declaration
      20261007000000_init/      Initial application schema
      20261020000000_curated_catalog/
                                Producer approval, packs, rights and discovery fields
      …                         Later: separate products, upload sessions, listen records,
                                Cashfree payments, subtype triggers, member plays
  public/images/                Static public branding assets
  scripts/smoke-preview.mjs      HTTP checks against a built preview server
  src/
    app/                        Pages, layouts, global styles and API handlers
      layout.tsx                Shared application shell and metadata
      globals.css               Design tokens, controls and global styles
      page.tsx                  Home page
      [username]/               Producer storefront and its client components
      admin/                    Catalog operations and approval controls
      api/                      Backend routes grouped by domain
      apply/                    Producer application flow
      checkout/[listingId]/        Guarded legacy checkout flow
      contact/                  Support contact information
      copyright/                Rights complaint instructions
      dashboard/                Producer studio and metadata editor
        settings/               Profile and storefront settings
        upload/                 Approved-producer upload page and server guard
      delivery-policy/          Digital delivery policy
      library/                  Saved sounds and historical licensed library
      login/                    Google sign-in entry
      onboarding/               Role, identity, terms and portfolio setup
      privacy/                  Privacy policy
      refund-policy/            Preview and future purchase refund policy
      register/                 Artist or producer sign-up entry
      search/                   Server filtering and client result cards
      sounds/[soundId]/         Public listing details
      terms/                    Terms and catalog rules
    components/
      beats/                    Listing card and save control
      home/                     Catalog grid and rotating hero headline
      layout/                   Navigation, footer and global audio player
      legal/                    Reusable policy page layout
      providers/                Client session provider
    lib/                        Server integrations, business rules and tests
    store/audio-player.ts       Browser playback and queue state
    types/next-auth.d.ts         Additional session and JWT fields
```

Square brackets denote URL parameters. `[username]` is a root-level catch-all segment for a single username, not a folder to rename for each producer. `[listingId]` refers to `Listing.id`. Separate `/beats/[listingId]` and `/sound-packs/[listingId]` routes enforce the product kind. `/sounds/[soundId]` is a legacy redirect. Shared metadata lives in `Listing`; subtype metadata lives in `Beat` or `SoundPack`, and each has separate licence plans. Identifiers are Prisma CUIDs. `slug` is a stored human-readable value, but public detail routes currently use the ID.

`page.tsx` renders a page, `layout.tsx` wraps a route subtree and `route.ts` handles HTTP requests. There is no central Express router or global authorization middleware: relevant pages and handlers perform their own checks. Dynamic route parameters use the asynchronous `params` convention in this codebase.

Generated directories such as `node_modules/` and `.next/`, generated `next-env.d.ts` and local `.env` files are not source documentation or code to copy between computers. Install dependencies and rebuild them on the new machine.

### Root configuration details

- `next.config.mjs` enables standalone deployment, compression and security-related response headers. Image optimization is currently disabled; many components use ordinary `<img>` elements. Configured image domains do not validate every ordinary image URL.
- `globals.css` defines the active warm-dark and orange palette from `/ui-preview` (see `docs/COLOR_GUIDE.md`), locally served Sora typography, shared `soundfuel-*` controls, focus rings and accessibility preferences. Named RGB tokens in `tailwind.config.ts` keep public pages and private tools consistent. The current redesign follows [Anthropic's frontend-design skill](https://github.com/anthropics/skills/tree/main/skills/frontend-design): subject-specific art direction, a single clear visual focal point, deliberate typography, plain labels and restrained surfaces. Instant feedback, keyboard access and reduced-motion/transparency alternatives remain in place. Sora's font and required licence live in `public/fonts/`; there are no external font-provider requests. Favicons and the Apple touch icon are rendered from the SVGs in `public/icons/` by `node scripts/generate-brand-icons.cjs`.
- `components/home/LandingPage.tsx` is the shared split-hero home presentation. The server home supplies real catalog data; development-only `/ui-preview` supplies clearly labelled local samples and tools. Both inherit the same colour tokens. The contained vinyl/percussion hero uses `public/images/soundfuel-editorial-hero.webp`, a marketing image rather than an uploaded audio product. Header navigation and the minimal legal footer are shared across all routes.
- `.dockerignore` excludes local environment files and build output from images. `.gitignore` excludes environment files while retaining `.env.example`.
- Dependency overrides pin compatible AWS and lint packages. Change related packages and the lockfile together, then run verification. Do not copy corporate registry credentials into this repository.

## 4 Pages and user interfaces

All page paths below are relative to `src/app/`.

| URL | Main source | Behavior and access |
| --- | --- | --- |
| `/` | `page.tsx` | Server queries for Trending (signed-in listens), newest listings, categories and collections; application CTA |
| `/search` | `search/page.tsx` | Curated server-side search, filters, sorting, totals and 24-item pages |
| `/beats/[listingId]` | `beats/[listingId]/page.tsx` | Beat-only details, preview, saves and indicative beat licence pricing |
| `/sound-packs/[listingId]` | `sound-packs/[listingId]/page.tsx` | Pack-only details, preview, saves and indicative pack pricing |
| `/sounds/[soundId]` | `sounds/[soundId]/page.tsx` | Legacy redirect to the matching product detail |
| `/[username]` | `[username]/page.tsx` | Approved producer only; publicly eligible listings, follows and social links |
| `/login` | `login/page.tsx` | Google sign-in; no password login |
| `/register` | `register/page.tsx` | Artist or producer intent passed into onboarding after Google sign-in |
| `/onboarding` | `onboarding/page.tsx` | Role, username, display name, legal name, terms and producer portfolio |
| `/apply` | `apply/page.tsx` | Producer explanation, sign-up entry or existing artist application form |
| `/dashboard` | `dashboard/page.tsx` | Producer access status, up to 100 owned listings, suggestions and review feedback |
| `/dashboard/upload` | `dashboard/upload/page.tsx` | File and listing form; `upload/layout.tsx` checks approved producer access |
| `/dashboard/settings` | `dashboard/settings/page.tsx` | Authenticated user's profile form; page is not limited to the producer role |
| `/library` | `library/page.tsx` | Authenticated user's latest 100 publicly eligible saved sounds and existing paid entitlements |
| `/admin` | `admin/page.tsx` | Admin-only producer and catalog review; queues use 20-item pages |
| `/checkout/[listingId]` | `checkout/[listingId]/page.tsx` | Beat checkout; redirects straight to the beat page while payments are off, or for accounts outside the sandbox tester list |
| Policy routes | Their respective `page.tsx` files | Contact, copyright, delivery, privacy, refund and terms copy |

`search/SearchResults.tsx`, `[username]/StorefrontBeats.tsx` and `library/LibraryBeatRow.tsx` handle interactive rendering for their server parents. `StorefrontActions.tsx` handles follows. `dashboard/EditListingForm.tsx` edits allowed metadata. `SettingsForm.tsx` uploads images and saves the current user's profile.

Admin controls are split by responsibility: `ProducerAccessAction.tsx` changes account approval, `AdminBeatAction.tsx` submits rights/publication/discovery decisions, and `PayoutAccountForm.tsx` is only displayed when commerce is enabled. Hiding a control is not the security check; the API must enforce the same restriction.

## 5 Shared components and client state

| File under `src/components/` | Responsibility |
| --- | --- |
| `beats/BeatCard.tsx` | Artwork, play/pause, title, producer link, type or genre and starting price |
| `beats/SaveSoundButton.tsx` | Save toggle, authentication entry and request feedback |
| `home/HomeBeats.tsx` | Responsive card grid and honest empty-catalog state (used by Saved sounds) |
| `home/LandingPage.tsx` | Homepage sections (hero, Trending, New, categories, more ways, collections, FAQ); data comes from `app/page.tsx` |
| `home/HeroBackdrop.tsx`, `home/TrackRail.tsx`, `home/CategoryShowcase.tsx`, `home/CollectionsRail.tsx` | Client pieces of the homepage: drifting cover art, playable listing rails, category tabs, collections carousel |
| `lib/cover-art.ts` | Brand artwork for the hero and fallback covers; replace images here |
| `layout/Navbar.tsx` | Sticky header: Beats / Sound packs menus, search, role-specific links, session and mobile menu |
| `layout/Footer.tsx` | Cream footer with discover, creator and policy links |
| `layout/AudioPlayer.tsx` | Browser audio element, seek, volume, queue controls and playback errors |
| `legal/PolicyPage.tsx` | Consistent policy typography and layout |
| `providers/SessionProvider.tsx` | Makes the NextAuth client session available through `useSession` |

`app/layout.tsx` wraps navigation, content, footer and player in the session provider. This keeps the audio component mounted across client navigation. `src/store/audio-player.ts` holds the current track, playing flag, duration, progress, volume and queue. It is in-memory state, not database storage or a persisted listening history; a full refresh resets it. `setTrack` selects a single-track queue, while `setQueue` can start a multi-track queue. Components using a card do not automatically create a playlist.

The player requests `/api/listings/[listingId]/preview`, not a master object. It uses `preload="none"`; playback failure pauses the UI and shows feedback. The preview endpoint does not increment `Listing.plays`, because requesting a URL is not a listen. Plays are counted by `POST /api/listings/[listingId]/listens`, which the player calls once per load after 10 seconds of actual playback, or half of a shorter preview (at least 5 seconds); seeking does not count (`src/lib/listen-policy.ts`). The server counts at most one listen per listener, listing and UTC day, using a `ListenRecord` row keyed by account ID, or for guests by an HMAC of IP address and user agent with `NEXTAUTH_SECRET`, so neither is stored. Producers playing their own listings are not counted. Production prunes `ListenRecord` rows older than three days every six hours (`src/lib/listen-prune-schedule.ts`).

Every counted listen adds to `Listing.plays`, the number shown on cards and used by the "Most played" sort. Only signed-in listens add to `Listing.memberPlays`, which ranks Trending on the home page, the catalog's "Trending now" section and the artwork chosen for genre and collection tiles (`trendingOrder` in `catalog.ts`). The playback threshold is enforced by the player, not the server, so a script can post guest listens without playing anything; that is why rankings ignore guest listens. Neither number is audited analytics.

## 6 Backend modules

All paths in this table are under `src/lib/`.

| Module | What a developer should use it for |
| --- | --- |
| `prisma.ts` | Shared Prisma client; development global reuse avoids hot-reload client proliferation |
| `auth.ts` | Google provider, user creation, username allocation and database-backed JWT/session fields |
| `env.ts` | Server environment parsing with Zod; imports the transformed commerce configuration |
| `payment-config.ts` | Pure parsing and effective two-switch payment gate; testable without server imports |
| `catalog.ts` | Public/storefront and marketplace predicates, public field selection, serialization, sorting and `trendingOrder` |
| `catalog-policy.ts` | Limits, genre choices, completeness scoring and publication eligibility rules |
| `upload-schema.ts` | Upload slot MIME and size validation, listing declaration and price validation |
| `listing-metadata.ts` | Strict allowlist for owner-editable metadata |
| `storage.ts` | AWS client, signed PUT/GET, multipart parts, object verification, conditional copy, staging clearance and image upload |
| `upload-session.ts`, `upload-session-cleanup.ts` | Staging/permanent key layout, part plan, session limits and the testable cleanup and audit logic |
| `upload-session-server.ts`, `upload-client.ts` | Session route guards and locking; browser upload, multipart and publish retries |
| `request.ts` | Origin checks, bounded body reads and the client IP (`clientIp`: Railway's `X-Real-IP`, else the right-most `X-Forwarded-For` hop) |
| `usernames.ts` | Reserved route names that must not become storefront usernames |
| `web-url.ts` | HTTP/HTTPS restriction for portfolio links; `isPlatformMediaUrl` for profile and banner images, which must be on the media CDN |
| `text.ts` | `singleLine` / `singleLineString`: names and titles with line breaks, control or bidi-override characters collapsed to one line |
| `image-type.ts`, `image-upload.ts` | Image type from content, header-read dimensions (at most 6000 px a side and 16 megapixels) and the shared upload reader |
| `utils.ts` | Class merging, INR formatting, display numbers, slugs and commission calculation |
| `contracts.ts` | Beat and sound-pack licence snapshot and plain-text agreement with SHA-256 content hash; user-supplied names and titles are rendered as single lines |
| `cashfree.ts` | Guarded Cashfree REST calls (orders, payments, refunds, vendors) and SDK webhook verification |
| `cashfree-logic.ts` | Pure payment rules: verification, order/refund payloads, webhook freshness and dedupe, settlement mapping, `exclusiveBlocksLicence` |
| `orders.ts` | Transactional fulfilment, refunds, settlements, exclusive-reservation release and the per-beat row lock (`lockBeat`) |
| `email.ts` | SES purchase email; no-op when payments or the sender are absent |

`*.test.ts` files are colocated with these rules. The server-only catalog module deliberately separates database queries and public response shape from pure scoring/validation modules that can be unit-tested without AWS or a running database.

## 7 Data model

`prisma/schema.prisma` is the main model reference. Structured records belong in PostgreSQL; audio and ZIP bytes do not.

| Model | Purpose and important constraints |
| --- | --- |
| `User` | Unique email and username; role, onboarding, producer approval, public profile and private legal/application data |
| `Listing` | Shared identity, owner, metadata, kind, publication, rights, discovery tier, internal readiness, `plays` (all counted listens) and `memberPlays` (signed-in listens; ranks Trending) |
| `ListenRecord` | One counted listen per listener key, listing and UTC day; only prevents double counting and is pruned after three days |
| `Beat` | One-to-one beat details: BPM/key and exclusive-sale state (`AVAILABLE`, `RESERVED` with expiry and order, `SOLD`) |
| `SoundPack` | One-to-one pack details: positive sample count |
| `ListingAsset` | S3 key, type, declared MIME, verified size and optional checksum; unique `(listingId, type)` |
| `UploadSession`, `UploadSessionFile` | One publish attempt: status (`OPEN`, `FINALIZING`, `PUBLISHED`, `EXPIRED`), expiry, resulting listing, and one staged file per slot with its multipart ID, ETag and checksum |
| `BeatLicensePlan` | Indicative price and stored beat rights/file flags; unique `(listingId, type)` |
| `SoundPackLicensePlan` | Pack pricing and independent commercial-use/redistribution rights |
| `OrderItem` | Purchased listing, price and immutable licence snapshot; exactly one matching licence |
| `Favorite` | User-to-listing save; unique `(userId, listingId)` |
| `Follow` | Follower-to-producer relationship; unique `(followerId, followingId)` |
| `Order` | Purchase ledger linking artist, producer, listing and plan; price split, expiry and immutable snapshot |
| `Agreement` | One per order; acceptance metadata, content, content hash and template version |
| `Payment` | One per order; provider payment ID is unique, along with capture/refund state |
| `PaymentEvent` | Unique provider event ID and webhook payload; intended deduplication record |
| `Entitlement` | One per order; active access grant and optional revocation time |
| `Download` | User/order asset access log with timestamp and request metadata |
| `Payout` | One per order; producer amount, provider transfer reference and status |
| `AuditLog` | Actor, action, entity and optional before/after metadata |

```text
User --owns--> Listing --has--> ListingAsset
                  |--kind BEAT--> Beat --> BeatLicensePlan
                  |--kind SOUND_PACK--> SoundPack --> SoundPackLicensePlan
User --saves-----> Listing
User --follows--> User

Commerce (gated)
Order --> artist User, producer User, OrderItem --> Listing and type-specific licence
  |--> Agreement
  |--> Payment
  |--> Entitlement
  |--> Payout
  |--> Download records
PaymentEvent stores provider event IDs separately
AuditLog records selected administrative and order actions
```

`User.role` and `User.producerStatus` answer different questions. The legacy `User.verified` flag is not a replacement for `producerStatus = APPROVED`. Prices are whole INR integers; Cashfree takes rupee amounts; comparisons are done in paise. A stored `BeatLicensePlan` is not evidence that someone purchased or accepted it.

Some relationships have cascading deletes, while transaction relationships preserve references. There is no account-deletion workflow implementing retention or order preservation. Do not delete users/listings directly in production without reviewing dependent records and retention requirements.

## 8 Identity and producer onboarding

### Google sign-in

1. Login or registration calls the Google provider through NextAuth.
2. `auth.ts` normalizes the email and finds the application `User`.
3. New users get a generated, non-reserved username, default `ARTIST` role and `onboardingComplete = false`. The application manages its own users rather than using Prisma `Account` and `Session` adapter tables.
4. The JWT callback rereads the database user and adds ID, role, username and onboarding status. The session callback exposes those values to pages and client components.
5. The onboarding page collects the remaining information and posts `/api/onboarding`; it refreshes the client session afterward.

There is no local password registration or password-reset system. Never accept an admin role from the onboarding form. The API accepts only `ARTIST` and `PRODUCER`, rejects reserved usernames and prevents completed onboarding from being rerun as a role-change endpoint.

Display names, legal names and listing titles are stored as single lines (`singleLineString` in `src/lib/text.ts`): line breaks, other control characters and bidirectional overrides become spaces before the length check. These values are written into licence agreements, where a line break could otherwise add a forged clause or party.

### Producer approval

New producers provide a legal name, portfolio link, terms acceptance and optional application notes. An existing onboarded artist can submit `/api/producer-application`, which changes the role to `PRODUCER` with status `APPLIED`. That upgrade form requires a note of at least 20 characters.

An admin examines the portfolio and changes access through `/api/admin/users/[userId]/producer-status`. The update and audit record run in a transaction. Approval enables uploads, not automatic marketplace placement. No bank/KYC collection is required in the preview.

| Producer state | Effect |
| --- | --- |
| `APPLIED` | Application pending; no upload access and no public producer storefront |
| `APPROVED` | Can upload and edit owned listings; eligible published listings can be public |
| `SUSPENDED` | Upload/edit access blocked; public catalog predicates exclude the producer |

Suspension changes public eligibility without deleting files or resetting all listing states. Reapproving a producer can make previously eligible listings public again; review their catalog before reinstatement. Admin and owner private-preview access is a separate authorization path.

## 9 Uploading and publishing

### Upload sequence

Uploads go into a short-lived upload session. Files are staged under `beats/staging/{sessionId}/` and copied to permanent keys only when publishing succeeds, so a listing never references a staging file.

1. `dashboard/upload/layout.tsx` checks producer approval before showing the form. API checks remain mandatory even if the form is protected.
2. When the producer picks the first file, the browser calls `POST /api/upload-sessions`. The server checks role, approval, storage, the artwork CDN and the catalog limit, then creates an `UploadSession` (status `OPEN`) that expires after 23 hours. A producer may hold 10 open sessions; creating an 11th retires the oldest.
3. Each audio file uploads as soon as it is selected. `POST /api/upload-sessions/{id}/files` validates the slot, MIME and size, records an `UploadSessionFile` and returns either:
   - **single** (files up to 32 MiB): a ten-minute signed PUT bound to the size, the browser-computed SHA-256 (`x-amz-checksum-sha256`), `AES256` encryption and `if-none-match: *`;
   - **multipart** (larger files): an S3 multipart upload with SHA-256 checksums. The browser sends 16 MiB parts, four at a time; each part gets its own signed URL from `…/files/{slot}/parts`, bound to that part's length and checksum, and is retried on its own if it fails.
4. `…/files/{slot}/complete` checks with S3 that every part arrived at the expected size, completes the multipart upload, then HEAD-checks size, MIME, encryption and checksum before marking the file complete and recording its ETag.
5. Artwork goes to `POST /api/upload-sessions/{id}/cover`. The server checks the image bytes (JPEG, PNG or WebP up to 5 MiB, and at most 6000 px a side and 16 megapixels read from the header) and stores it in the session's staging prefix. The dimension limit matters because covers are decoded server-side for link-preview cards, and a small file can declare a huge canvas. Profile images still use `POST /api/upload`, with the same checks.
6. Selecting a replacement file starts a new staged object and discards the previous one. Every write to a session locks the session row and requires it to be `OPEN`, so nothing changes once publishing has claimed it.
7. On Publish the browser validates the form, waits for unfinished uploads (retrying failed ones) and sends the metadata, `sessionId` and chosen `slots` to `POST /api/listings`.
8. The handler checks legal name and approval, then claims the session (`OPEN` → `FINALIZING`) with a conditional update. It re-validates the full listing, HEAD-checks every staged file against its recorded ETag, size, MIME and encryption, and copies each into its permanent key with `CopySourceIfMatch`: `beats/{type}/{producerId}/{sessionId}.{ext}` for audio and `profile/{producerId}/{sessionId}-cover.{ext}` for artwork.
9. One transaction rechecks approval, locks the producer row, checks the 100-listing limit, creates the listing, assets and plans, and marks the session `PUBLISHED` with its listing. Only then does the browser see success. Staging files are deleted after the response.

**Retries are safe.** A repeated publish request for a `PUBLISHED` session returns the existing listing. A request that finds the session `FINALIZING` gets `409` with `retry: true`, and the browser retries with backoff. If finalising fails (S3, database or validation), the session returns to `OPEN`; a crashed attempt's claim lapses after five minutes. Permanent keys are derived from the session, so a retried copy overwrites the same key instead of creating another file.

**Abandoned uploads are removed automatically.** The web service runs a cleanup every 15 minutes (`src/instrumentation.ts`; `UPLOAD_CLEANUP_INTERVAL_MINUTES`, `0` disables it, and development is off unless set). Each run:
- marks `OPEN` sessions past their expiry, and `FINALIZING` sessions stuck for over an hour after expiry, as `EXPIRED`;
- deletes every object under `beats/staging/{sessionId}/` and aborts unfinished multipart uploads there, for expired and published sessions;
- for expired sessions only, deletes the permanent copies an unfinished publish may have made. These keys are derived from the session ID, and an expired session can never be published, so they can never be referenced. The job still confirms no listing file or cover uses them first;
- deletes expired session records 30 days after their files were cleared.

So an abandoned upload's files are gone within about 23 hours 15 minutes. Cleanup only accepts a `beats/staging/<uuid>/` prefix, never touches permanent keys, and runs safely on several replicas at once. The S3 lifecycle rule in `infra/s3-lifecycle.json` is the backup: it expires anything under `beats/staging/` after 2 days and aborts unfinished multipart uploads after 1 day, even if the job stops.

| Object state | How it is recognised | Cleanup |
| --- | --- | --- |
| Uploading or waiting to publish | Under `beats/staging/{id}/`, session `OPEN` and not expired | None |
| Abandoned | Under `beats/staging/{id}/`, session expired | Scheduled job, then lifecycle backup |
| Published | Permanent key referenced by a `ListingAsset` | Never automatic, including unpublished or restricted listings |
| Unpublished permanent copy | `beats/{type}/{producer}/{sessionId}.{ext}` or `profile/{producer}/{sessionId}-cover.{ext}` of an expired session | Scheduled job, with the session's staging files |
| Other unreferenced permanent file | Older key formats, or files of listings removed when an account was deleted | Reported by `npm run uploads:cleanup -- --audit`; deleted manually |

**Reloading the page keeps the work.** The form draft and session ID are kept in the tab's `sessionStorage`, tagged with the producer's user ID. They survive a reload or tab restore, and are cleared on publish, on sign-out or when the tab closes. A draft is restored only for the account that saved it; another account's draft is discarded, because it can hold private rights evidence. On load, `GET /api/upload-sessions/{id}` reports the session's files:
- finished files reappear as uploaded, without being chosen again, and the preview player and artwork use five-minute signed links to the staged copies;
- an interrupted large file asks for the same file again. The browser then skips every part S3 already holds whose SHA-256 matches, and re-sends the rest.

While any upload or publish is in progress, the browser shows its "Leave site?" warning. Cleanup never depends on that warning or on the page closing.

`npm run uploads:cleanup` runs the same cleanup on demand: a dry run by default, `-- --apply` to clean, `-- --audit` for the orphan report. It needs `DATABASE_URL`, `AWS_REGION` and `AWS_S3_MEDIA_BUCKET`. The application's S3 credentials need `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject`, `s3:ListBucket`, `s3:ListBucketMultipartUploads`, `s3:ListMultipartUploadParts` and `s3:AbortMultipartUpload` on the media bucket. Bucket CORS must allow `PUT` from the site with the headers in `infra/s3-cors.json`. File limits are enforced on the submitted metadata and again after upload; a signed PUT is not itself a complete bandwidth/storage quota system.

### File rules

| Listing | Required | Optional | Limits |
| --- | --- | --- | --- |
| Beat | `PREVIEW` MP3 and `MP3` master | WAV master and stems ZIP | Preview 20 MiB; each other file 500 MiB |
| Sound pack | `PREVIEW` MP3 and `PACK` ZIP with sample count | Cover artwork | Same audio/ZIP limits |

The code expresses these limits as binary bytes even though the UI labels them MB. Duplicate slots are rejected. A pack cannot include the beat MP3/WAV/stems package; packs must contain original recordings rather than redistributable third-party sample libraries.

New beat submissions create three plan records. Basic is active; Premium requires WAV; Exclusive requires WAV and stems. Pack submissions create a `SOUND_PACK` plan with a single indicative price. Beat prices must be nondecreasing from Basic to Premium to Exclusive; the minimum submitted price is INR 499. Editing pricing is not exposed through the owner metadata endpoint.

### Publication decision

```text
Approved producer submits a valid listing
  |-- any accepted declaration --> rights DECLARED --> PUBLISHED and MARKETPLACE (live immediately)

Admin moderates after publication (optional, never blocking)
  |-- standout work ------------> FEATURED
  |-- keep out of discovery ----> STOREFRONT
  |-- rights concern -----------> REVIEW_REQUIRED / RESTRICTED, or UNPUBLISHED
```

Producer approval is the only gate before publication. `AiDisclosure` is `NONE`, `ASSISTED` or `GENERATED`. Generated submissions are rejected by the schema; assisted production is disclosed publicly. These are producer declarations, not audio-analysis results. Sampled beats require evidence notes of at least 20 characters, kept private for later moderation. All submissions require `rightsWarranty = true`, stored as a warranty timestamp. Metadata verification does not prove legal ownership or inspect ZIP/audio content.

### Preview access

`GET /api/listings/[listingId]/preview` permits public eligible listings, the listing owner or an admin. It selects only the `PREVIEW` key and issues a five-minute S3 GET redirect with a no-store response. It never substitutes a master when a preview is missing. Signed links are bearer links until expiry; suspension prevents new public links but does not revoke already-issued links immediately.

## 10 Discovery and readiness scoring

### Visibility rules

The two query predicates in `catalog.ts` are the central read-side policy:

```text
Public storefront or listing eligibility
  status = PUBLISHED
  rightsStatus = DECLARED
  aiDisclosure != GENERATED
  producer role = PRODUCER
  producerStatus = APPROVED

Marketplace eligibility
  all public eligibility rules
  discoveryTier = MARKETPLACE or FEATURED
```

Use the first predicate for direct listing/storefront visibility and the second for marketplace home/search/API discovery. New uploads are `MARKETPLACE`; `STOREFRONT` is only set by an admin as a moderation choice, and producers see it in the dashboard. Rights restrictions cannot be bypassed by promotion; no paid-promotion implementation exists.

`catalogSelect` explicitly selects public fields. `serializeCatalogItem` removes the preview asset selection and supplies an application preview route. Never replace it with unrestricted Prisma model spreading in a public response: evidence, legal identity, numeric scores and master keys belong on private paths.

### Internal readiness calculation

`qualityScore` is the database name, but the algorithm is completeness scoring, version `readiness-v1`.

| Check | Points |
| --- | ---: |
| Preview present | 25 |
| WAV master for beat or ZIP for pack | 25 |
| Cover artwork present | 10 |
| Description at least 80 characters | 10 |
| At least three tags | 10 |
| Both region and instruments supplied | 10 |
| Beat BPM and key or pack sample count | 10 |

Total: 100. An admin sees the number; producers see missing-check suggestions. The score never gates visibility; it only orders the marketplace. Musical quality, clearance and authenticity remain moderation decisions. If the algorithm changes, update its version, tests and a deliberate backfill strategy; stored scores do not recalculate merely because the function changed.

### Search and ordering

`q` searches title, description, genre, region and instruments using case-insensitive database contains filters. It is not vector search or a recommendation model. `kind` is `BEAT` or `SOUND_PACK`; genre is a separate exact filter. Search text is trimmed and capped at 80 characters.

Recommended ordering is discovery tier descending (FEATURED first), readiness descending, creation time descending and stable ID descending. `newest` uses creation time and ID; `popular` ("Most played") uses `plays`; `price_low` uses stored `startingPrice` and ID. Trending sections use `trendingOrder`: signed-in listens (`memberPlays`), then creation time and ID (section 5). Sorting happens in the database before the 24-item page slice. The API returns an array; the search page separately counts matching records for its pagination UI.

## 11 Editing and administration

An approved owner can PATCH only title, description, region, instruments and tags. `listingMetadataSchema` rejects extra keys, including ownership, rights, status, prices, scores and assets. Sold listings cannot be edited.

Every successful metadata edit recalculates readiness. It preserves rights restrictions, publication status and discovery tier, so the listing stays live. The database update includes the previous `updatedAt`; a concurrent change returns a conflict rather than overwriting another decision. Producers must contact support for file replacement, declaration corrections or pricing changes.

Listing moderation is optional and happens after publication. An admin decision supplies publication status, rights status, discovery tier and a reason of at least 10 characters. The handler recalculates readiness and checks producer approval, rights, AI eligibility and required files/warranty before (re)publication. It writes the review and an audit record transactionally. Sold listings cannot be republished through this route. Selecting a tier on a draft does not make it public; the read-side predicates still apply.

The admin page can listen to private previews and read evidence notes. It does not contain a comprehensive evidence-file uploader, master-file inspection portal, litigation process or full content editing UI. Some corrections remain controlled maintenance tasks. Audit records cover producer status decisions and catalog reviews; not every profile or owner metadata edit creates an audit entry.

## 12 API reference

Handlers live beneath `src/app/api/`. Bodies are JSON unless stated otherwise. NextAuth manages its own OAuth callbacks and session endpoints.

| Method and route | Access and behavior |
| --- | --- |
| GET/POST `/api/auth/[...nextauth]` | NextAuth provider callbacks, sign-in/out and session handling |
| POST `/api/onboarding` | Signed-in user with incomplete onboarding; identity, role and terms |
| POST `/api/producer-application` | Onboarded artist; applies to become a producer |
| GET `/api/listings` | Public curated discovery; `q`, `kind`, `genre`, `sort`, `page` |
| POST `/api/listings` | Approved producer with legal name; publishes an upload session idempotently (`sessionId`, `slots` and listing fields) |
| PATCH `/api/listings/[listingId]` | Approved owner; strict metadata update; publication, rights and discovery tier are preserved |
| GET `/api/listings/[listingId]/preview` | Public eligibility or private owner/admin permission; signed preview redirect |
| POST `/api/listings/[listingId]/listens` | Anyone, same origin; records a qualified listen once per listener, listing and day; signed-in listens also count toward Trending |
| POST `/api/upload-sessions` | Approved producer; opens a 23-hour upload session |
| GET `/api/upload-sessions/[id]` | Session owner; staged files, finished parts for resuming, and signed preview links |
| POST `/api/upload-sessions/[id]/files` | Session owner; registers an audio/ZIP slot and returns a signed PUT or a multipart plan |
| POST `/api/upload-sessions/[id]/files/[slot]/parts` | Session owner; signed URL for one checksummed part |
| POST `/api/upload-sessions/[id]/files/[slot]/complete` | Session owner; completes and verifies the staged file |
| POST `/api/upload-sessions/[id]/cover` | Session owner; multipart field `file`, staged listing artwork (type, size and dimension checks) |
| POST `/api/upload` | Authenticated user; multipart field `file` for a profile or banner image on the media CDN (same checks) |
| POST `/api/favorites` | Authenticated user; `{ listingId }` toggles a public eligible listing save |
| POST `/api/follow` | Authenticated user; `{ userId }` toggles following an approved producer; self-follow blocked |
| GET `/api/user/profile` | Authenticated user; own profile and private account fields |
| PATCH `/api/user/profile` | Authenticated user; profile allowlist, not role/approval changes; `profileImage` and `banner` must be HTTPS URLs on the media CDN |
| PATCH `/api/admin/users/[userId]/producer-status` | Admin; `{ producerStatus }` and audit record |
| PATCH `/api/admin/listings/[listingId]` | Admin; publication, rights, discovery and feedback |
| PATCH `/api/admin/users/[userId]/payout-account` | `503 PAYMENTS_DISABLED` unless commerce is on; admin links a producer's Easy Split vendor |
| POST `/api/checkout` | `503 PAYMENTS_DISABLED` unless commerce is on (sandbox: listed testers only); creates the order, agreement and Cashfree order for one beat licence |
| POST `/api/payments/verify` | `503 PAYMENTS_DISABLED` unless commerce is on; confirms the buyer's order with Cashfree |
| POST `/api/webhooks/cashfree` | `503 PAYMENTS_DISABLED` unless commerce is on; SDK-verified Cashfree events |
| POST `/api/admin/orders/[orderId]/refund` | `503 PAYMENTS_DISABLED` unless commerce is on; admin full refund |
| GET `/api/orders/[orderId]/agreement` | Authenticated buyer or producer on that order; plain-text agreement and hash |
| GET `/api/orders/[orderId]/download/[assetType]` | Buyer with PAID order and active entitlement; allowed MP3/WAV/STEMS only |
| GET `/api/health` | Liveness response; no dependency check |
| GET `/api/ready` | Runs database `SELECT 1`; 503 on failure |

Common responses include 400 for validation, 401/403 for access checks, 404 for absent/ineligible resources, 409 for conflicts or limits and 503 for disabled/unconfigured capabilities. Exact handling is per route; there is no global error-normalization layer. Some older handlers parse JSON without catching malformed input, so callers must handle non-success responses robustly.

Mutating application routes use `sameOrigin`. If `Origin` is present, it must match `APP_URL` (or the request origin when `APP_URL` is unset); malformed origins fail. Without `Origin`, the request must carry `Sec-Fetch-Site: same-origin` or `none`, which browsers always send. A non-browser client can set those headers, so the check stops cross-site browser requests only and is not a substitute for session and ownership checks. Because it compares against `APP_URL`, mutations sent from another hostname (for example the `*.up.railway.app` domain) are rejected. Provider webhooks use signatures rather than browser origin checks.

## 13 Environment configuration

Copy variable names from [`.env.example`](../.env.example). Values belong in an ignored local `.env` or Railway Variables. Do not put secrets in source code, screenshots, support messages or `NEXT_PUBLIC_*` keys.

| Variable | Purpose and preview requirement |
| --- | --- |
| `DATABASE_URL` | Required PostgreSQL URL; private service connection in Railway, public URL only when connecting from outside |
| `NEXTAUTH_SECRET` | Required random session secret, at least 32 characters; keep stable across restarts |
| `NEXTAUTH_URL` | Required full deployed URL or localhost URL for auth |
| `APP_URL` | Required application origin; used for origin validation and generated links |
| `GOOGLE_CLIENT_ID` | Required Google web OAuth client |
| `GOOGLE_CLIENT_SECRET` | Required server-side Google OAuth secret |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | Required valid working address; intentionally public and embedded during build |
| `AWS_REGION` | Required; typically `ap-south-1` for the configured AWS resources |
| `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` | Optional explicit credentials; if omitted, SDK uses its default credential provider chain, requiring a configured role/environment |
| `AWS_S3_MEDIA_BUCKET` | Needed for media operations; blank means uploads/previews are unavailable |
| `AWS_CLOUDFRONT_URL` | Required for producer uploads and profile images; serves public `profile/` objects only. Its host is the only one allowed for profile and banner images and for artwork fetched into link-preview cards |
| `AWS_SES_FROM_EMAIL` | Not needed for preview; purchase email also requires payments enabled |
| `PAYMENTS_ENABLED` | Literal `false` until the public launch (section 18) |
| `COMMERCE_LAUNCH_APPROVED` | Literal `false` until the public launch; independent safety gate |
| `CASHFREE_ENVIRONMENT`, `CASHFREE_CLIENT_ID`, `CASHFREE_CLIENT_SECRET` | Sandbox keys for testing; production keys only for the public launch. The secret also verifies webhooks |
| `CASHFREE_SANDBOX_CHECKOUT`, `CASHFREE_SANDBOX_TESTERS` | Sandbox checkout for the listed accounts only; keep false in production |
| `PLATFORM_COMMISSION_BPS` | Commission in basis points; default 1500, or 15 percent, with no cap |
| `LEGAL_TEMPLATE_VERSION` | Parsed legacy setting; new plans currently use schema defaults rather than automatically taking this variable |
| `ADMIN_EMAIL` | Optional seed input identifying the Google account to promote |
| `ADMIN_USERNAME`, `ADMIN_DISPLAY_NAME` | Optional seed inputs for a newly created admin |
| `PORT` and `HOSTNAME` | Deployment listener settings; Docker defaults to 3000 and `0.0.0.0` |

`env.ts` validates server settings when imported. A native build can fail before startup if mandatory variables are missing, even with payments disabled. The Docker builder supplies non-production placeholders for server settings and accepts the public support email as a build argument. Runtime Railway Variables must override these with actual service settings. Changing the public support address requires a rebuild.

The schema accepts a nonempty `DATABASE_URL`, but Prisma additionally requires the PostgreSQL protocol. An old `file:...` SQLite URL will not work. Never use `NEXT_PUBLIC_DATABASE_URL` or expose AWS/Google secrets through a client prop.

## 14 Local setup

Use a separate development database and bucket where possible. Install Git, Node.js 22 and PostgreSQL 16, or use an isolated development database on Railway.

```bash
git clone https://github.com/abhishek-1243/marketplace.git
cd marketplace
npm ci
```

For a fresh clone on PowerShell:

```powershell
Copy-Item .env.example .env
```

Populate mandatory variables. Generate a session secret locally:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Then run:

```bash
npm run db:generate
npm run db:deploy
npm run dev
```

Open `http://localhost:3000`. Set both application URLs to that origin and register `http://localhost:3000/api/auth/callback/google` in the development Google web client. Google testing accounts/consent configuration must permit the developer account.

Without S3, database-backed browsing and accounts can run, but real upload/playback flows cannot be verified. The seed creates no fake producers or demo beats, so an empty home page is expected until approved creators upload.

Never copy `node_modules`, `.next` or production `.env` files as the deployment method. Clone, configure, install and build. Keep the lockfile so another computer uses the same dependency graph.

## 15 Database migrations and administration

| Command | Intended use |
| --- | --- |
| `npm run db:generate` | Regenerate Prisma client after install or schema edits; does not migrate tables |
| `npm run db:deploy` | Apply committed migrations to a configured database |
| `npm run db:migrate -- --name descriptive_name` | Create/apply a new migration in a development database |
| `npm run db:seed` | Bootstrap/promote one admin when `ADMIN_EMAIL` is provided |
| `npm run db:studio` | Inspect data locally; treat it as privileged database access |
| `npm run setup` | Generate, run development migration and seed; not a production deployment command |

There is no `db:setup` script. Do not use migration reset or `db push` as a shortcut against production.

The initial migration creates the base catalog and dormant transaction records. The curated-catalog migration adds producer status, pack types, rights/discovery fields, metadata, readiness/version fields, indicative starting-price backfill and database checks on score/price ranges.

The second migration preserves rows but deliberately changes their public eligibility: existing producers default to `APPLIED`, existing listings to `REVIEW_REQUIRED` and `STOREFRONT`. An admin must approve producers and resolve/review inventory before it returns publicly. Back up first; do not assume migration success means the old catalog remains visible.

For schema changes, edit `schema.prisma`, generate a new migration on development PostgreSQL, inspect the SQL, regenerate the client, update callers/tests and commit the new migration directory. Do not edit an already-applied migration. Existing untracked schemas need a deliberate Prisma baseline rather than a reset. Production rollback of an additive schema is not the same operation as redeploying an earlier application image.

To bootstrap an admin, supply `ADMIN_EMAIL` in the local environment and run the seed against the intended database, then sign in through Google using that same email. No password is created. A newly inserted admin has completed onboarding; the existing-user update changes role and the legacy verified flag but does not rewrite all onboarding/profile fields. Use an already-onboarded account or inspect that state before handing over access. Remove bootstrap values from routine environments when no longer needed.

## 16 Railway deployment

The intended arrangement is one Next.js service and one PostgreSQL service in the same Railway project, with S3 for media. `railway.json` sets the pre-deploy migration command and the `/api/ready` health check; other Railway project settings (variables, region, domains) remain part of the operator handover.

### Build and runtime

The Dockerfile installs OpenSSL on Alpine, installs locked dependencies, generates Prisma and runs the Next.js build. Its final non-root image contains the standalone server, static output and public assets. It starts with `node server.js`, not a separate API server. Do not override it with a migration command or assume the final image contains the full source checkout.

Set `NEXT_PUBLIC_SUPPORT_EMAIL` before building; the Dockerfile declares its `ARG`. Runtime credentials are Railway Variables, not Dockerfile edits. Keep both commerce switches false. The listener defaults to port 3000 on all interfaces; Railway routing must target the actual listener port.

### Release sequence

1. Connect the intended GitHub branch and add PostgreSQL in the same project.
2. Reference PostgreSQL's private `DATABASE_URL` in the application service. Choose the available nearby region for both services together, subject to Railway availability.
3. Set Google credentials, session secret, support address, AWS region and the two false payment flags. Set `NEXTAUTH_URL` and `APP_URL` to the actual HTTPS domain.
4. Add that domain's `/api/auth/callback/google` to the Google web client. When switching to a custom domain, update both application URLs and the callback configuration.
5. Apply migrations before serving the new application. The final image includes the Prisma CLI, its engines and `prisma/migrations`, and `railway.json` runs `node node_modules/prisma/build/index.js migrate deploy` as the pre-deploy command; a failed migration stops the deploy. The seed toolchain (`tsx`) is not in the image, so run seeding from a source checkout.
6. If running commands from another computer, use the database's public connection URL for that local process, not the internal hostname. Keep the application on the private URL. Do not commit either URL.
7. Deploy the existing Dockerfile; normally leave custom build/start commands unset. Use `/api/health` for liveness and `/api/ready` for database readiness.
8. Seed the admin if needed. Verify login, permissions, uploads, review, search and the disabled-commerce smoke paths. Configure backups, monitoring and managed rate limits before inviting creators.

`/api/ready` tests database connectivity only, not schema completeness, Google credentials, S3 permissions, CORS or the CDN. An HTTP 200 there does not prove the entire product works. No actual Railway/AWS/Google resources are provisioned by installing this repository.

## 17 Development and verification

### Standard checks

```bash
npm run db:generate
npx prisma validate
npm run typecheck
npm run lint
npm test
npm run build
npm run test:smoke
```

Provide the required environment before validation/build. `npm run check` combines lint, typecheck, unit tests and build, but does not apply migrations or run the HTTP smoke script. `npm start` serves a completed local production build; it is different from the standalone Docker entrypoint.

| Test file or tool | What it checks |
| --- | --- |
| `catalog-policy.test.ts` | Publication restrictions, completeness scoring, beat/pack declarations and upload metadata limits |
| `mvp-policy.test.ts` | Reserved usernames, executable URL schemes and strict metadata edit fields |
| `payment-config.test.ts` | Default-off commerce, two-switch requirement, key matching and invalid settings |
| `cashfree-logic.test.ts` | Payment verification, order and refund payloads, webhook freshness, settlements and the exclusive-sale rule |
| `contracts.test.ts` | Licence agreement content, and that names and titles cannot add lines |
| `security.test.ts` | Origin checks, client IP, body limits, profile URL and CDN rules, single-line names, image type and dimension limits, rate limiter |
| `listens.test.ts` | Listen threshold, seek handling, listener keys and retention |
| `utils.test.ts` | Commission calculation and slug generation |
| `scripts/smoke-preview.mjs` | Built-server health, four disabled payment endpoints, selected public pages, checkout redirect and origin rejection |
| `upload-session.test.ts`, `upload-client.test.ts`, `upload-draft.test.ts` | Key layout, part plans, cleanup safety, multipart/resume/retry behaviour in the browser client, and draft parsing |
| `scripts/test-uploads.ts` (`npm run test:uploads`) | Live upload flow against a running server, a `_test` database and a real test bucket |

The smoke script starts its own server on port 3101 and shuts it down afterward. It needs a completed build and valid environment; keep that port free. It forces both commerce switches off. It does not log into Google, upload to S3, exercise admin reviews or test financial settlement.

`npm run test:uploads` signs in as a temporary approved producer by minting a session token with `NEXTAUTH_SECRET`, so it needs no Google login. It needs the server already running with the same environment, and checks:
- S3 CORS for `UPLOAD_TEST_CORS_ORIGIN` (default `APP_URL`);
- checksum rejection and conditional-write protection;
- a single and a multipart upload, including resume state;
- artwork, publishing and an idempotent repeat publish;
- staging cleanup after publishing, and cleanup of an expired session's staging files and unpublished copies.

It refuses to run unless the database name ends in `_test` and `UPLOAD_TEST_CONFIRM_BUCKET` equals `AWS_S3_MEDIA_BUCKET`. It deletes its own user, listing and S3 keys at the end.

CI runs on pull requests and pushes to `main`, with a read-only `GITHUB_TOKEN` that checkout does not persist (pull-request code runs in the job). It starts disposable PostgreSQL 16, installs dependencies, generates/validates Prisma, applies migrations, typechecks, lints, tests, builds and runs HTTP smoke checks. CI OAuth/AWS values are placeholders, not live integration tests. There is no browser end-to-end suite or measured coverage gate in this repository.

### Safe change workflow

Start from the agreed branch, inspect local changes and applicable repository instructions, and use a feature branch. Trace the relevant server query and mutation, not just the visible form. Keep unrelated work intact, use a pull request for review and include any migration/variable changes in the handover. Never assume a local change is deployed until the commit is pushed, the intended Railway branch builds successfully and the running application is checked.

For a new field, update the Prisma model/migration if persisted, the relevant validation schema, API write allowlist, public DTO if appropriate, UI, tests and handbook. Do not expose every new column automatically. For a new rule, update both write-side validation and read-side eligibility where required.

## 18 Commerce architecture (Cashfree)

### Gate semantics

`env.COMMERCE_MODE` is `off`, `sandbox` or `live` (`src/lib/payment-config.ts`).

- **live:** both `PAYMENTS_ENABLED` and `COMMERCE_LAUNCH_APPROVED` are literal `"true"`, `CASHFREE_ENVIRONMENT=production` and production keys are set (a `TEST…` App ID is refused). Everyone can buy.
- **sandbox:** `CASHFREE_SANDBOX_CHECKOUT=true` with `CASHFREE_ENVIRONMENT=sandbox` and `TEST…` keys. Only accounts listed in `CASHFREE_SANDBOX_TESTERS` see the licence button, checkout and verification; everyone else gets the same `503 PAYMENTS_DISABLED` as the public preview. Sandbox cannot be combined with live. The public switches stay false.
- **off:** the default. Checkout redirects to listing details; checkout, verification, webhook, payout-vendor PATCH and refund POST return `503 PAYMENTS_DISABLED` before auth or database work, and no page loads Cashfree's script. Historical agreements and entitled downloads stay available.

### Transaction sequence

1. `POST /api/checkout` validates an active beat plan, onboarding, legal names, non-self purchase, an INR price, a linked Easy Split vendor (`User.cashfreeVendorId`) and a 10-digit Indian mobile (Cashfree requires `customer_phone`). Prices come only from the stored plan.
2. One transaction locks the beat row (`lockBeat`), then creates the pending order, licence snapshot, agreement/acceptance/hash and payment record. An exclusive plan is reserved with a single conditional update, so only one of two simultaneous buyers succeeds; the reservation and Cashfree order both expire after 20 minutes. A non-exclusive plan is refused while the beat is `SOLD` or has an unexpired reservation (`exclusiveBlocksLicence`).
3. `src/lib/cashfree.ts` creates the Cashfree order (`x-api-version` pinned in `cashfree-logic.ts`) with `order_id` = our order ID and `order_splits` = the producer's exact share. The browser receives only the `payment_session_id` and opens Cashfree's hosted checkout (JS SDK v3, `_self` redirect).
4. Cashfree returns the buyer to `/checkout/complete?order_id=…`, which calls `POST /api/payments/verify`. The server checks ownership, fetches the order's payments from Cashfree and fulfils only on a `SUCCESS` payment whose order ID, amount and currency match (`findVerifiedPayment`). Browser-reported success is never used.
5. `POST /api/webhooks/cashfree` verifies `x-webhook-signature` with Cashfree's SDK (`PGVerifyWebhookSignature`, error analytics disabled) over the raw body, rejects timestamps older than 72 hours or in the future, and de-duplicates on `x-idempotency-key` (body hash fallback). Payment events re-run the same server-side verification, so the order completes even if the buyer never returns.
6. `fulfillOrder` takes the same beat lock, then claims `PENDING_PAYMENT → PAID` with a conditional update, so duplicate or concurrent confirmations create one entitlement. These are cancelled and refunded in full automatically:
   - a payment for a cancelled or expired order;
   - an exclusive whose reservation was lost;
   - an exclusive when a non-exclusive licence was paid after its checkout, because its agreement's schedule of earlier licences would be incomplete;
   - a non-exclusive licence paid while the beat is reserved or sold exclusively.

   The beat lock is always taken before any order row, in both checkout and fulfilment, to keep the lock order consistent.
7. Refunds (`POST /api/admin/orders/[id]/refund`, admin only) are full refunds with `refund_splits` taking the producer's share back from their vendor balance. Access is suspended when requested; `REFUND_STATUS_WEBHOOK` (re-read from Cashfree) marks the order `REFUNDED` and the payout `REVERSED`, or restores access if Cashfree rejects it.
8. `VENDOR_SETTLEMENT_*` webhooks are stored in `VendorSettlement` and move the vendor's payouts captured in the settlement's IST date range (`PROCESSING → PAID`, failed/bank-reversed settlements → `FAILED`). Cashfree's split/settlement report remains the authoritative per-order record.
9. A licensed download checks the buyer, PAID order, active entitlement and file-inclusion flags.

### Testing

- Unit tests: `payment-config.test.ts` (gates) and `cashfree-logic.test.ts` (verification, splits, refunds, webhook freshness/dedupe, settlements).
- Sandbox end-to-end checklist: `npx tsx --env-file=.env scripts/test-payments.ts` against a running server (sandbox keys, `CASHFREE_SANDBOX_CHECKOUT=true`, the script's buyer emails in `CASHFREE_SANDBOX_TESTERS`, an effective legal date, AWS credentials for a test bucket) and a `_test` database. No vendor is needed. It covers: tester-only sandbox, unverified-seller and invalid-mobile refusals, agreement-hash binding, success, no split on the Cashfree order, delivery (signed file redirect, unpurchased tier refused, other buyer refused, agreement hash, receipt), failed/pending/dropped payments, browser-closed (webhook), duplicate/delayed/forged/stale webhooks, manual payout gating and bank reconciliation, refund before payout (reversed) and after payout (recovery blocks further payouts until fully repaid), simultaneous exclusive buyers and late payments, and a sound-pack purchase with ZIP delivery. `PAYMENT_TEST_REAL_WEBHOOKS=true` waits for Cashfree's own webhook instead of a locally signed one.

### Before going live

Production Easy Split activation and vendor KYC, counsel-approved producer terms and contracts, GST invoices, sound-pack licences and downloads, partial refunds and disputes, a reconciliation job for orders left pending, and a second successful payment on an already-paid order (rare) all still need work. Enabling the two public switches is a separate, verified release.
## 19 Security and operating boundaries

### Boundaries to preserve

- Recheck session, ownership and current database producer approval on mutations. Client roles and hidden buttons are not authorization.
- Keep the public catalog allowlist. Private scores, evidence, legal names, payout identifiers and master keys must not become public props or JSON.
- Use private S3 buckets with public access blocked. Give the application only required prefix-scoped `PutObject`/`GetObject` permissions; HEAD uses object read permission. Prefer short-lived/default-chain credentials where supported, otherwise restrict and rotate explicit keys.
- Configure CORS for the actual website origin, PUT and the content-type, encryption, conditional-write and `x-amz-checksum-sha256` headers (`infra/s3-cors.json`). Localhost is a separate development origin.
- Apply `infra/s3-lifecycle.json` so staging uploads expire even if the scheduled cleanup stops. `put-bucket-lifecycle-configuration` replaces all existing rules, so merge it with any rules already on the bucket.
- If CloudFront is configured, expose `profile/*` through controlled origin access and deny `beats/*`. Audio previews are signed; production files must not become alternate public CDN URLs.
- Treat signed URLs as secrets until expiry. A public listening preview can still be downloaded/captured; it is not DRM.
- Images shown to other visitors come only from the media CDN: profile and banner URLs are checked on write and again when the storefront renders. An arbitrary image host would see every visitor's IP address.
- Take the client IP only from `clientIp` (`request.ts`). Railway's edge sets `X-Real-IP`; the first `X-Forwarded-For` entry is whatever the client sent.
- Keep user-supplied names and titles single-line wherever they enter a line-based record such as an agreement.
- Put authentication, uploads, previews and mutations behind host/WAF rate limits. Keep backups and test restoration. Never log provider secrets or raw connection strings.

### Current operating gaps

There is no distributed rate limiter (limits are per process), server-side proof of playback for listens, malware scanner, audio decoder verification, ZIP content inspection, per-user byte quota beyond the open-session limit, S3 cleanup when an account is deleted (`npm run uploads:cleanup -- --audit` reports those files), automated infringement detection or generative-audio detector. Size and MIME checks operate on metadata and do not establish the file's true contents. Declarations and editorial review do not certify legal clearance. Contact/copyright pages provide a support process, not a built-in support ticketing or dispute-management system.

Dynamic catalog pages query PostgreSQL per request; there is no explicit Redis catalog cache or specialist search index. Search uses contains filters and offset pagination. Start performance investigations with query plans, database connections, image size, preview delivery and client bundle/network behavior; do not add services before identifying the bottleneck. Ordinary image elements and disabled Next.js image optimization are deliberate current facts, not an optimized-media guarantee.

The Google callback treats the returned email as the account identity and records verification in the application. Review provider email-verification requirements when hardening authentication or adding providers; do not turn an email field in a client payload into an account-linking mechanism.

## 20 Troubleshooting

| Symptom | First checks |
| --- | --- |
| Empty home/search but uploaded listings exist | Producer approved; rights DECLARED; status PUBLISHED; AI disclosure not GENERATED; discovery tier MARKETPLACE or FEATURED |
| Listing is on storefront but absent from search | An admin set it to STOREFRONT-only; change the tier in the admin page rather than weakening the public query |
| Listing disappeared after an edit | Owner edits preserve status, rights and tier; check for an admin moderation decision or a producer suspension |
| Trending does not change with plays | Trending ranks signed-in listens (`memberPlays`); guest listens only change the displayed count and "Most played" |
| Profile image save rejected | The URL must be an HTTPS URL on `AWS_CLOUDFRONT_URL`; upload through the settings form rather than pasting a link |
| Image upload rejected as too large | Over 6000 px a side or 16 megapixels, even if the file is under 5 MB; resize before uploading |
| Old catalog disappears after migration | Existing producer and rights defaults need admin review; data was not necessarily deleted |
| Upload access denied | Current database producer role/status, legal name and 100-listing limit; form access alone is insufficient |
| S3 PUT fails | Correct bucket/region/credentials, CORS origin and headers (including `x-amz-checksum-sha256`), encryption and conditional header; existing-key reuse should fail |
| Files uploaded but listing save failed | Check HEAD/copy permission, declared MIME/size/encryption, complete metadata and declarations. The session reopens, so publishing again resumes it; any copied permanent files appear in `uploads:cleanup -- --audit` |
| Staging files are not cleaned up | `AWS_S3_MEDIA_BUCKET` set on the web service, `UPLOAD_CLEANUP_INTERVAL_MINUTES` not `0`, delete/list/abort permissions, and the "Upload cleanup" log lines; the lifecycle rule removes them after 2 days regardless |
| Artwork reports 503 | Both bucket and CloudFront URL required for the artwork route |
| Preview reports 404 or 503 | Public/owner/admin permission, PREVIEW asset, bucket configuration and S3 object existence |
| Save or follow fails | Active session, correct CUID and public target eligibility; self-follow is invalid |
| Mutation reports Invalid origin | `APP_URL` must match the browser's full origin, including scheme and port; check custom-domain configuration |
| Google redirect mismatch | Exact deployed callback `/api/auth/callback/google`, URL variables and correct OAuth client |
| Role seems stale | Refresh the session/sign in again and verify the application database User; do not rely only on UI state |
| Admin seed does nothing | `ADMIN_EMAIL` must exist in that command's environment and the target database must be correct |
| Prisma rejects database URL | Use PostgreSQL, not legacy SQLite; external computer needs public URL rather than Railway private DNS |
| Runtime is up but database pages fail | `/api/health` does not test DB; inspect `/api/ready`, migrations and application logs |
| Railway migration command missing | Minimal Docker runner lacks the migration toolchain; run from source/release job |
| Checkout returns 503 or redirects | Expected while commerce is off, or in sandbox for accounts not in `CASHFREE_SANDBOX_TESTERS`; do not bypass the gate to make the test pass |
| Checkout says the beat is being sold exclusively | An exclusive reservation is pending (20 minutes) or the exclusive was sold; non-exclusive licences are blocked meanwhile |
| Build fails with environment errors | Native build needs mandatory variables; Docker also needs valid public support-email build input |
| Windows test runner reports spawn EPERM | Local sandbox/process policy may block test workers; use an authorized environment, not production code workarounds |

## 21 Where to make common changes

| Task | Main edit points and checks |
| --- | --- |
| Change homepage sections | `app/page.tsx` (queries), `components/home/LandingPage.tsx` (layout); keep marketplace predicate |
| Change the favicon | `public/icons/soundfuel-favicon.svg` (32-unit pixel grid; keep bar edges on even units), then re-export the 16/32/48 PNGs, `favicon.ico` and the 180 px touch icon |
| Change brand styling | `app/globals.css`, layout components, public branding; inspect mobile and keyboard focus |
| Add search filters | `lib/catalog-filters.ts`, `components/beats/CatalogPage.tsx` and GET `api/listings`; preserve matching server filters and sort-before-pagination |
| Change what Trending ranks by | `trendingOrder` in `lib/catalog.ts` and the listens route; keep guest-inflatable counts out of rankings |
| Change public visibility | `catalog.ts`, publication rules, admin handler and tests; verify saves, storefront and preview paths |
| Change completeness weights | `catalog-policy.ts`, its tests, version and stored-score backfill plan |
| Add an upload format | Prisma enum/migration, upload schema, storage verification, form slots and entitlement policy |
| Add editable metadata | `listing-metadata.ts`, owner PATCH, editor UI, score calculation and public DTO where needed |
| Change producer application | Onboarding/apply pages, both application APIs, User model and admin presentation |
| Change approval behavior | Producer-status handler, public predicates and upload/edit permission checks |
| Add OAuth provider | `auth.ts`, provider account identity/linking design, session types and onboarding tests |
| Enable public purchases | Complete "Before going live" (section 18), then set both switches with production keys; never just remove 503 responses |
| Change legal copy | Policy pages and `contracts.ts` as applicable; review versioning and acceptance evidence with counsel |
| Add environment variable | `.env.example`, `env.ts` or pure payment schema, Docker build/runtime inputs, CI and docs |
| Change schema | Prisma model, new migration, generated client, callers, tests and deployment sequence |

## 22 Developer handover checklist

### First day

1. Obtain repository access, the intended development branch and approved development service credentials through a secure channel. Obtain Railway/AWS/Google access only at the required permission level.
2. Read README, MVP scope, this guide, Prisma schema, catalog policy, auth and upload handlers in that order.
3. Install and migrate an isolated database, configure OAuth and start the site with payments off.
4. Sign in as an artist; save a selected sound and follow its producer.
5. Use separate producer/admin accounts: apply, approve, upload an original beat and pack, confirm both appear in the marketplace immediately, then test moderation (feature, storefront-only, unpublish).
6. Edit a selected listing and verify it stays live with its discovery tier. Test sampled work staying private and suspension hiding public inventory.
7. Run static/unit/build/smoke checks and record any environment-specific failures before changing behavior.

### Before handing over a release

- Identify the exact deployed commit/branch, Railway project/service and domain, variable owners and release/migration process. Never include secret values in the handover document.
- Confirm database backups, restore ownership, AWS bucket/CDN prefixes, OAuth callback and support inbox.
- State whether migrations and admin seed have run; note existing-catalog reapproval work.
- Confirm the intended commerce mode (normally both public switches false) and that the disabled-endpoint checks pass for it.
- Verify real-account and media flows in addition to CI. Include permission, restriction and private-field checks, not only the happy path.
- Update this guide, README and MVP scope when behavior or deployment requirements change. Share the document through GitHub review so it stays aligned with the code.
