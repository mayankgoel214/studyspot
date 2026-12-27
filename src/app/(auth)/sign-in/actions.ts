"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAuth, safeNext } from "@/lib/auth";
import { checkCodeLimit, visitorKeyFrom } from "@/lib/rate-limit";
import { ensureProfile } from "@/lib/queries";

const EmailSchema = z.email("That doesn't look like a valid email.");
const CodeSchema = z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code from the email.");

const UNAVAILABLE = "Sign-in is unavailable right now. You can still browse the map.";

export type SignInState =
  | { step: "email"; error?: string }
  | { step: "code"; email: string; error?: string };

export async function sendCode(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const parsed = EmailSchema.safeParse(formData.get("email"));
  if (!parsed.success) return { step: "email", error: parsed.error.issues[0]!.message };

  const auth = getAuth();
  if (!auth) return { step: "email", error: UNAVAILABLE };

  if (!checkCodeLimit(visitorKeyFrom(await headers())).allowed) {
    return { step: "email", error: "That is a lot of codes. Try again in an hour." };
  }

  const email = parsed.data.toLowerCase();
  const { error } = await auth.emailOtp.sendVerificationOtp({ email, type: "sign-in" });
  if (error) {
    console.error(`[sign-in] could not send a code: ${error.code ?? error.status} ${error.message}`);
    return { step: "email", error: UNAVAILABLE };
  }
  return { step: "code", email };
}

export async function verifyCode(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const email = EmailSchema.safeParse(formData.get("email"));
  if (!email.success) return { step: "email", error: email.error.issues[0]!.message };

  const code = CodeSchema.safeParse(formData.get("code"));
  if (!code.success) return { step: "code", email: email.data, error: code.error.issues[0]!.message };

  const auth = getAuth();
  if (!auth) return { step: "email", error: UNAVAILABLE };

  const { data, error } = await auth.signIn.emailOtp({ email: email.data, otp: code.data });
  if (error || !data) {
    // 400 is a wrong or expired code, 403 is too many tries at one.
    const wrongCode = error?.status === 400 || error?.status === 403;
    if (!wrongCode) console.error(`[sign-in] could not check a code: ${error?.code} ${error?.message}`);
    return {
      step: "code",
      email: email.data,
      error: wrongCode
        ? "That code is wrong or has expired. Check the email, or ask for a new one."
        : "We couldn't check that code. Ask for a new one and try again.",
    };
  }

  const next = safeNext(formData.get("next")?.toString());
  const profile = await ensureProfile(data.user);
  const complete = profile.year && profile.major;
  redirect(complete ? next : `/onboarding?next=${encodeURIComponent(next)}`);
}
