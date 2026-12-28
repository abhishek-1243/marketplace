import { NextResponse, type NextRequest } from "next/server";
import { canonicalHostRedirect } from "@/lib/seo-host";

// One public origin: www and http serve the same pages, so Google files them as duplicates. They permanently redirect
// to APP_URL (https://soundfuel.in). The Railway URL is not redirected (its canonical tags point to APP_URL), and API
// routes never are. (RSC payloads are marked noindex in next.config.mjs, because Next removes their markers before
// middleware runs.)
export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const target = canonicalHostRedirect({
    method: request.method,
    host: request.headers.get("x-forwarded-host") ?? request.headers.get("host"),
    proto: request.headers.get("x-forwarded-proto"),
    pathname,
    search,
    appUrl: process.env.APP_URL,
  });
  return target ? NextResponse.redirect(target, 308) : NextResponse.next();
}

export const config = {
  // Pages only: skip APIs, build assets, images, icons and other files with an extension (robots.txt, sitemap.xml
  // and preview images are served on whichever host was requested).
  matcher: ["/((?!api/|_next/|og/|icons/|images/|fonts/|.*\\.[a-z0-9]+$).*)"],
};
