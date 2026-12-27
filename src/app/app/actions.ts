"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { bookingSlots } from "@/lib/domain";
import { ensureProfile } from "@/lib/queries";
import { checkReportLimit, visitorKeyFrom } from "@/lib/rate-limit";

const ReportSchema = z.object({
  spot_id: z.string(),
  status: z.enum(["open", "fill", "full"]),
});

/**
 * Files an occupancy report.
 *
 * No account required. Asking someone to sign up before they can answer "is
 * this room busy right now" is how a crowdsourced product ends up with no
 * crowd, and it is why the deployed app was unusable to anyone who was not
 * already a user. A signed-in report carries its author; a signed-out one
 * carries none.
 */
export async function submitReport(formData: FormData) {
  const parsed = ReportSchema.safeParse({
    spot_id: formData.get("spot_id"),
    status: formData.get("status"),
  });
  if (!parsed.success) return { ok: false, error: "Invalid report" };

  const limit = checkReportLimit(visitorKeyFrom(await headers()));
  if (!limit.allowed) {
    return {
      ok: false,
      error: "That is a lot of reports in one hour. Try again a bit later.",
    };
  }

  try {
    const user = await getCurrentUser();
    if (user) await ensureProfile(user);
    await db()`
      insert into reports (spot_id, user_id, status)
      values (${parsed.data.spot_id}, ${user?.id ?? null}, ${parsed.data.status})`;
  } catch (error) {
    console.error("[report] not saved:", error);
    return { ok: false, error: "Your report didn't go through. Try again in a moment." };
  }

  revalidatePath(`/app/spot/${parsed.data.spot_id}`);
  revalidatePath("/app");
  return { ok: true };
}

const SaveSchema = z.object({ spot_id: z.string() });

export async function toggleSaved(formData: FormData) {
  const parsed = SaveSchema.safeParse({ spot_id: formData.get("spot_id") });
  if (!parsed.success) return { ok: false, error: "Invalid spot" };

  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Not signed in" };

  const { spot_id } = parsed.data;
  let saved: boolean;
  try {
    await ensureProfile(user);
    const removed = await db()`
      delete from saved_spots where user_id = ${user.id} and spot_id = ${spot_id} returning spot_id`;
    saved = removed.length === 0;
    if (saved) {
      await db()`
        insert into saved_spots (user_id, spot_id) values (${user.id}, ${spot_id}) on conflict do nothing`;
    }
  } catch (error) {
    console.error("[save] not changed:", error);
    return { ok: false, error: "Couldn't save that spot" };
  }

  revalidatePath(`/app/spot/${parsed.data.spot_id}`);
  revalidatePath("/app/saved");
  return { ok: true, saved };
}

const BookingSchema = z.object({
  spot_id: z.string(),
  room_id: z.string(),
  starts_at: z.string(),
  duration_min: z.coerce.number().int().min(15).max(240),
});

// Postgres's code for a row that breaks bookings_no_overlap.
const EXCLUSION_VIOLATION = "23P01";

export async function createBooking(formData: FormData) {
  const parsed = BookingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: "Missing booking details" };
  const { spot_id, room_id, starts_at, duration_min } = parsed.data;

  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Not signed in" };

  if (!bookingSlots().some((slot) => slot.startsAt === starts_at)) {
    return { ok: false, error: "That start time has passed. Go back and pick another." };
  }

  let bookingId: string | undefined;
  try {
    await ensureProfile(user);
    const [booking] = await db()`
      insert into bookings (user_id, spot_id, room_id, starts_at, ends_at)
      select ${user.id}, spot_id, id, ${starts_at}::timestamptz,
             ${starts_at}::timestamptz + make_interval(mins => ${duration_min}::int)
      from rooms where id = ${room_id} and spot_id = ${spot_id}
      returning id`;
    bookingId = booking?.id;
  } catch (error) {
    if ((error as { code?: string }).code === EXCLUSION_VIOLATION) {
      return { ok: false, error: "Someone has that room for part of that time. Pick another time or a shorter stay." };
    }
    console.error("[booking] not saved:", error);
    return { ok: false, error: "The booking didn't go through. Try again in a moment." };
  }
  if (!bookingId) return { ok: false, error: "That room doesn't exist." };

  revalidatePath("/app/bookings");
  redirect(`/app/spot/${spot_id}/booked?id=${bookingId}`);
}
