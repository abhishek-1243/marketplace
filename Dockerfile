# syntax=docker/dockerfile:1.7
FROM node:22-alpine AS base
RUN apk add --no-cache openssl

FROM base AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM base AS builder
WORKDIR /app
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
ENV DATABASE_URL=postgresql://build:build@localhost:5432/build
ENV NEXTAUTH_URL=http://localhost:3000
ENV NEXTAUTH_SECRET=build-only-secret-at-least-32-characters-long
# Canonical, Open Graph and sitemap URLs on prerendered pages use APP_URL, so the build must see the real origin.
# Railway passes the service variable APP_URL as a build argument; the default only suits local builds.
ARG APP_URL=http://localhost:3000
ENV APP_URL=$APP_URL
ENV GOOGLE_CLIENT_ID=build-client
ENV GOOGLE_CLIENT_SECRET=build-secret
ENV AWS_REGION=ap-south-1
ENV AWS_ACCESS_KEY_ID=build-key
ENV AWS_SECRET_ACCESS_KEY=build-secret
ENV AWS_S3_MEDIA_BUCKET=build-bucket
ENV AWS_CLOUDFRONT_URL=https://media.example.com
ENV AWS_SES_FROM_EMAIL=build@example.com
ENV PAYMENTS_ENABLED=false
ENV COMMERCE_LAUNCH_APPROVED=false
ARG NEXT_PUBLIC_SUPPORT_EMAIL
ENV NEXT_PUBLIC_SUPPORT_EMAIL=$NEXT_PUBLIC_SUPPORT_EMAIL
# Operator and policy details are baked into the prerendered legal, contact, about and pricing pages and the footer.
# Railway passes service variables with these names as build arguments; changing one needs a redeploy.
ARG LEGAL_OPERATOR_TYPE LEGAL_OPERATOR_NAME LEGAL_COMPANY_NAME LEGAL_COMPANY_CIN LEGAL_REGISTERED_ADDRESS LEGAL_GSTIN \
    LEGAL_CONTACT_PHONE LEGAL_SUPPORT_HOURS LEGAL_EMAIL LEGAL_PRIVACY_EMAIL LEGAL_GRIEVANCE_OFFICER_NAME \
    LEGAL_GRIEVANCE_OFFICER_EMAIL LEGAL_GRIEVANCE_OFFICER_PHONE LEGAL_ESCALATION_CONTACT LEGAL_ESCALATION_EMAIL \
    LEGAL_SEAT_CITY LEGAL_EFFECTIVE_DATE LEGAL_PAYOUT_SCHEDULE
ENV LEGAL_OPERATOR_TYPE=$LEGAL_OPERATOR_TYPE LEGAL_OPERATOR_NAME=$LEGAL_OPERATOR_NAME LEGAL_COMPANY_NAME=$LEGAL_COMPANY_NAME \
    LEGAL_COMPANY_CIN=$LEGAL_COMPANY_CIN LEGAL_REGISTERED_ADDRESS=$LEGAL_REGISTERED_ADDRESS LEGAL_GSTIN=$LEGAL_GSTIN \
    LEGAL_CONTACT_PHONE=$LEGAL_CONTACT_PHONE LEGAL_SUPPORT_HOURS=$LEGAL_SUPPORT_HOURS LEGAL_EMAIL=$LEGAL_EMAIL \
    LEGAL_PRIVACY_EMAIL=$LEGAL_PRIVACY_EMAIL LEGAL_GRIEVANCE_OFFICER_NAME=$LEGAL_GRIEVANCE_OFFICER_NAME \
    LEGAL_GRIEVANCE_OFFICER_EMAIL=$LEGAL_GRIEVANCE_OFFICER_EMAIL LEGAL_GRIEVANCE_OFFICER_PHONE=$LEGAL_GRIEVANCE_OFFICER_PHONE \
    LEGAL_ESCALATION_CONTACT=$LEGAL_ESCALATION_CONTACT LEGAL_ESCALATION_EMAIL=$LEGAL_ESCALATION_EMAIL \
    LEGAL_SEAT_CITY=$LEGAL_SEAT_CITY LEGAL_EFFECTIVE_DATE=$LEGAL_EFFECTIVE_DATE LEGAL_PAYOUT_SCHEDULE=$LEGAL_PAYOUT_SCHEDULE
# Official social profiles: the footer icons on prerendered pages and the homepage's structured data.
ARG SEO_SAME_AS
ENV SEO_SAME_AS=$SEO_SAME_AS
RUN npx prisma generate
RUN npm run build

FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/prisma ./node_modules/prisma
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/@prisma ./node_modules/@prisma
USER nextjs
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 CMD wget -q -O - http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "server.js"]
