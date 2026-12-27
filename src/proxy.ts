import { NextResponse, type NextRequest } from "next/server";
import { getAuth } from "@/lib/auth";

// Only the routes that are private to one person. Browsing the map, opening a
// spot and reading its recent reports need no account.
const PROTECTED = ["/app/bookings", "/app/saved", "/app/profile", "/onboarding"];

// Booking a room is private too, but it lives under a spot's public detail
// page, so it is matched by suffix rather than by prefix.
const PROTECTED_SUFFIXES = ["/book", "/booked"];

function signInUrl(request: NextRequest): URL {
  const url = new URL("/sign-in", request.url);
  url.searchParams.set("next", request.nextUrl.pathname);
  return url;
}

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const isProtected =
    PROTECTED.some((p) => path === p || path.startsWith(p + "/")) ||
    PROTECTED_SUFFIXES.some((suffix) => path.endsWith(suffix));
  if (!isProtected) return NextResponse.next();

  const auth = getAuth();
  if (!auth) return NextResponse.redirect(signInUrl(request));

  const { pathname, search } = signInUrl(request);
  return auth.middleware({ loginUrl: pathname + search })(request);
}

export const config = {
  matcher: ["/app/:path*", "/onboarding/:path*"],
};
