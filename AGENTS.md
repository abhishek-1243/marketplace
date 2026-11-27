# Agent notes

## Verification
- `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` (or `npm run check` for all four).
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
