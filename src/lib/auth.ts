import { createNeonAuth, type NeonAuth } from "@neon/auth/next/server";
import { cache } from "react";

let instance: NeonAuth | null | undefined;

/**
 * Neon Auth, or null when it has not been configured. The map is public, so a
 * missing setting should switch sign-in off rather than take the site down.
 */
export function getAuth(): NeonAuth | null {
  if (instance === undefined) {
    const baseUrl = process.env.NEON_AUTH_BASE_URL;
    const secret = process.env.NEON_AUTH_COOKIE_SECRET;
    instance = baseUrl && secret ? createNeonAuth({ baseUrl, cookies: { secret } }) : null;
  }
  return instance;
}

export type CurrentUser = { id: string; email: string };

/** The signed-in person, or null. Looked up once per request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const auth = getAuth();
  if (!auth) return null;
  const { data } = await auth.getSession();
  return data?.user ? { id: data.user.id, email: data.user.email } : null;
});

/** Where to go after signing in. Only paths on this site, never another one. */
export function safeNext(next: string | null | undefined): string {
  return next && /^\/(?![/\\])/.test(next) ? next : "/app";
}
