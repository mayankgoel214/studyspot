"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser, safeNext } from "@/lib/auth";
import { db } from "@/lib/db";

const PALETTE = [
  "#6f9b6c",
  "#d39a3b",
  "#c45a4a",
  "#6b4f37",
  "#8a6e54",
  "#5a8b6e",
  "#a78c70",
  "#7a9659",
  "#3a2614",
];

const Schema = z.object({
  display_name: z.string().min(1).max(60),
  year: z.enum(["Freshman", "Sophomore", "Junior", "Senior", "Grad", "Other"]),
  major: z.string().min(1).max(80),
  next: z.string().optional(),
});

export type OnboardingState =
  | { status: "idle" }
  | { status: "error"; message: string };

export async function completeOnboarding(
  _prev: OnboardingState,
  formData: FormData,
): Promise<OnboardingState> {
  const parsed = Schema.safeParse({
    display_name: formData.get("display_name"),
    year: formData.get("year"),
    major: formData.get("major"),
    next: formData.get("next") ?? undefined,
  });
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]!.message };
  }
  const user = await getCurrentUser();
  if (!user) return { status: "error", message: "Not signed in." };

  const color =
    PALETTE[Math.abs(hash(user.id)) % PALETTE.length] ?? PALETTE[0]!;

  const { display_name, year, major } = parsed.data;
  try {
    await db()`
      insert into profiles (id, display_name, year, major, avatar_color)
      values (${user.id}, ${display_name}, ${year}, ${major}, ${color})
      on conflict (id) do update set
        display_name = excluded.display_name,
        year = excluded.year,
        major = excluded.major,
        avatar_color = excluded.avatar_color`;
  } catch (error) {
    console.error("[onboarding] profile not saved:", error);
    return { status: "error", message: "That didn't save. Try again in a moment." };
  }
  redirect(safeNext(parsed.data.next));
}

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}
