# Agent notes

## User preferences
- Do not take or deliver screenshots unless the user asks for them again; verify with typecheck, lint and tests instead.

## Verification
- `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` (or `npm run check` for all four).
- Uploads use sessions: files stage under `beats/staging/{sessionId}/` and are copied to permanent keys on publish.
  Cleanup runs in-process every 15 min in production (`src/instrumentation.ts`); `npm run uploads:cleanup` is the manual
  dry run (`-- --apply`, `-- --audit`). Logic and tests: `src/lib/upload-session*.ts`, `src/lib/upload-client.ts`.
- Live upload test (needs a running server, `_test` DB and a test bucket): `npx tsx --env-file=.env scripts/test-uploads.ts`
  with `UPLOAD_TEST_CONFIRM_BUCKET` set to the bucket name. See the handbook's testing section.
- Legal markdown must render the same with any line endings: `.gitattributes` forces LF for `legal-documents/*.md`, and
  `src/lib/legal-documents.ts` normalises CRLF/CR/BOM first. A CRLF regression previously hung the build (heap OOM).
- `next build` adds its distDir's types to `tsconfig.json`; revert that if you build into a non-default distDir.
- Brand icons: edit the SVGs in `public/icons/` (and `public/images/soundfuel-mark.svg`), then run
  `node scripts/generate-brand-icons.cjs` to regenerate the 16/32/48 px PNGs, `public/favicon.ico` and the Apple touch PNG.
  The browser-tab favicon deliberately keeps the original tangerine `#FF852E` (clearer at 16/32 px); everything else uses `#FF5E1F`.
- Hero tiles come from `src/lib/hero-images.json`; `npm run images:hero` rebuilds it from `public/images/background-animation`
  (seeded shuffle, so adding or removing originals changes the tile order).
- Payments: ordinary Cashfree PG with MANUAL producer transfers for new orders (no Easy Split). See `docs/MANUAL_PAYOUT_LAUNCH.md`.
  Prepare the immutable agreement at `/api/checkout/prepare`, then accept its hash at `/api/checkout`. Producers complete `/seller-setup`
  and admin verification. `/admin/payouts` is the complete outstanding ledger; reserve before the external bank transfer, mark paid
  only after confirmation. Eligibility: first Friday IST strictly after 14 days. Historic orders remain LEGACY_SPLIT.
  Keep payment/producer acceptance versions in `commerce-policy.ts` consistent with policies. No automatic tax remittance or filing.
  Cashfree adapter: `src/lib/cashfree.ts`; pure rules: `src/lib/cashfree-logic.ts`. Sandbox checklist:
  `npx tsx --env-file=.env scripts/test-payments.ts` (running server, `_test` DB, `CASHFREE_SANDBOX_CHECKOUT=true`,
  an effective legal-publication date and the script's buyer emails in `CASHFREE_SANDBOX_TESTERS`; no vendor ID). The `cashfree-pg` SDK is used only for
  webhook signatures, always with error analytics off (it otherwise reports to Cashfree's Sentry). `@sentry/*` and
  `es-module-lexer` are pinned in `overrides` to versions over 7 days old.
- SEO: public pages build metadata with `pageMetadata()` (`src/lib/seo.ts`), which returns an absolute title so the brand
  appears once (`composeTitle`), plus description, canonical, Open Graph and X card. Fixed-page copy lives in
  `src/lib/seo-pages.ts`, listing/storefront copy in `src/lib/seo-listing.ts`; tests enforce titles of at most 60 and
  descriptions of 120 to 160 characters, and forbid preview-only wording. Preview images: `/og/soundfuel.png`, `/og/listing/[id]`,
  `/og/producer/[username]` (`src/lib/og-card.tsx`; flat colours keep PNGs under 300 KB). `robots.ts` blocks
  AI-training crawlers only; `sitemap.ts` lists marketplace listings, approved storefronts and fixed pages. Prerendered
  pages read `APP_URL` at build time (Docker `ARG`). New top-level routes must be added to `usernames.ts` reserved names.
- Tests use `node:test` via tsx (`src/**/*.test.ts`); keep testable helpers free of `server-only` imports.
- Rankings: Trending (home rail, catalog "Trending now", genre/collection artwork) uses `trendingOrder` in `src/lib/catalog.ts`, which
  sorts by `Listing.memberPlays` (signed-in listens only). Guest listens add only to `plays` (displayed count and "Most played"),
  because the 10 s playback threshold (`src/lib/listen-policy.ts`) is client-side and guest listens are easy to fake.
- Exclusive sales: checkout and `fulfillOrder` take `lockBeat` (beat row `FOR UPDATE`) before any order row. Non-exclusive licences are
  refused or refunded while `exclusiveBlocksLicence` holds (`src/lib/cashfree-logic.ts`).
- Untrusted text and media: names and titles use `singleLineString` (`src/lib/text.ts`) because they go into licence agreements;
  images are limited to 6000 px a side and 16 MP from the header (`src/lib/image-type.ts`); profile and banner images must pass
  `isPlatformMediaUrl` (media CDN only). The client IP comes from `clientIp` in `src/lib/request.ts` (Railway's `X-Real-IP`).
- Footer social icons (Instagram, Facebook, Reddit, X) come from `SEO_SAME_AS` via `src/lib/social-links.ts`, the same list as the
  homepage's Organization.sameAs; a network without a URL shows no icon. Marks are Simple Icons (CC0) paths in `SocialIcons.tsx`.
- Header (`Navbar.tsx`): signed in, it shows "View storefront ↗" (approved producers, new tab) and an account button (avatar +
  name) opening the account menu (Creator studio, Upload, Saved sounds, Profile settings, Sign out); phones keep the menu icon,
  since that one menu also holds Beats and Sound packs. The session carries `displayName`, `profileImage` and `producerStatus`, read in the jwt callback (`src/lib/auth.ts`).
- Creator studio (`src/app/dashboard/`): no sidebar, the same site footer as every page. Toolbar: one filter `<select>` (left) and the
  homepage-style Beats / Sound packs pills (right). Card actions live in a ⋯ menu (`CardMenu`). The next-step card (`StudioHero`) is
  the orange "signature" panel. `StudioDashboard.tsx` shows details only for a chosen release: a pane that slides in on the right at >=1200 px (X button or Escape closes it, sliding out) or
  a bottom sheet below, never both. Editing state (`EditState` in `EditListingForm.tsx`) lives in the dashboard, with an
  unsaved-changes guard for selection changes, closing, links and unload. Rules (listing state/groups incl. Drafts, required vs
  optional files, edit validation, draft progress) are pure in `src/lib/studio.ts` (tested). `useUploadDraft` reads the browser
  upload draft plus the server upload session's files; it feeds both the hero and the Drafts group. `PATCH /api/listings/[id]`
  returns `fields` (one message per field) on 400.
- Avatars: `src/lib/user-avatar.ts` wraps blobatar (`blobatar/uri`, MIT, pinned 2.7.0, no dependencies), seeded by the lowercased
  username (account ID before onboarding). The header's account button (`Navbar.tsx` `Avatar animated`) always shows the
  generated avatar, animated: inline SVG from `blobatar/react` with `animate="always"` plus the global `blobatar/motion.css`
  (still under prefers-reduced-motion). `blobatar/react` is deprecated in favour of `@blobatar/react` (same component) and
  is removed in blobatar v3: switch the import before upgrading. The account drawer (desktop menu card and phone menu card)
  shows the profile photo when there is one, else the static image; the storefront (`ProducerAvatar`) shows the uploaded
  photo, else the same static image.
- Storefront (`src/app/[username]/`): `page.tsx` loads data and renders the pure `StorefrontView` (banner hero fading into the
  page, round `ProducerAvatar`, "@username · N beats · N followers", bio, Follow + Share; social links only in the JSON-LD sameAs), then
  `StorefrontBeats` (Beats / Sound packs pills, client-side sort, 4-column cards with `hideProducer`). Styles in `storefront.module.css`.
- Buyer journey: listing licence cards (`LicenceOptions`) link to `/checkout/[id]?plan=<planId>` to preselect the licence.
  `ListingDetail` loads data and renders the pure `ListingDetailView`. Checkout (`CheckoutClient.tsx`, `checkout.module.css`) is
  three labelled steps (Licence, Agreement, Payment) with a sticky order summary; `/checkout/complete` gets a server-loaded summary
  of the buyer's own order. Licence wording for every screen comes from `src/lib/licence-display.ts`; browser-safe mobile
  validation is `src/lib/phone.ts` (re-exported by `cashfree-logic.ts`).
- OG cards embed artwork at 320 px (`ART_SIDE` in `src/lib/og-card.tsx`); larger photos push PNGs past WhatsApp's ~300 KB preview limit.
- Upload drafts in `sessionStorage` carry the producer's `ownerId` and are only restored for that account; sign-out clears them.
- Schema changes on this laptop: write the migration SQL by hand under `prisma/migrations/`, then regenerate the client with the
  stub-engine `prisma generate --no-engine` described below; `npm run test:db` runs in CI.

## Dependencies on the BNY laptop
- The configured registry (`artifact.bny.net/.../bnym-npm-prod`) proxies Chainguard Libraries, which rebuilds
  many npm packages from source. Their tarball hashes differ from npmjs.org, so `npm ci` against the committed
  lockfile fails with EINTEGRITY ("tarball data ... seems to be corrupted").
- The committed `package-lock.json` must keep the official npmjs.org hashes: GitHub Actions and the Railway
  Docker build install from public npm.
- Local-only install: copy the lockfile aside, delete every `integrity` field, run `npm ci`, then restore the
  original lockfile. Never commit the stripped or Chainguard-hashed lockfile.
- When changing dependencies, use `npm install <pkg> --package-lock-only`, then reset the `integrity` of every
  changed entry to the value from `npm view <pkg>@<version> dist.integrity --registry=https://registry.npmjs.org/`.
- Prisma engine downloads (binaries.prisma.sh) are blocked by the proxy. For typecheck/build only:
  set `PRISMA_SCHEMA_ENGINE_BINARY` and `PRISMA_QUERY_ENGINE_LIBRARY` to empty stub files and run
  `npx prisma generate --no-engine`. That client cannot query a database.
