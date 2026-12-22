# Agent notes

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
- Payments: Cashfree (`src/lib/cashfree.ts` adapter, pure rules in `src/lib/cashfree-logic.ts`). Sandbox end-to-end checklist:
  `npx tsx --env-file=.env scripts/test-payments.ts` (running server, `_test` DB, `CASHFREE_SANDBOX_CHECKOUT=true`,
  `PAYMENT_TEST_VENDOR_ID`, the script's buyer emails in `CASHFREE_SANDBOX_TESTERS`). The `cashfree-pg` SDK is used only for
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
