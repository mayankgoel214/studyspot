import "server-only";
import { cache } from "react";
import { getCurrentUser, type CurrentUser } from "@/lib/auth";
import { CAMPUS_ROOMS, CAMPUS_SPOTS } from "@/lib/campus";
import { db } from "@/lib/db";
import {
  computeOccupancy,
  type BusyPeriod,
  type ProfileRow,
  type ReportWithProfile,
  type RoomRow,
  type SpotComputed,
  type SpotRow,
} from "@/lib/domain";

// The database driver returns timestamps as Date objects. The app passes them
// around as ISO strings, so queries that select one go through toISO.
function toISO(at: Date): string {
  return at.toISOString();
}

/** A built-in spot. Nothing is known about how busy it is, and it says so. */
function withoutReports(spot: SpotRow): SpotComputed {
  return { ...spot, occPct: null, reportCount: 0, lastReport: null, recentReports: [] };
}

function logFallback(where: string, reason: unknown) {
  console.error(`[${where}] showing built-in spots, live reports are off:`, reason);
}

function withReports(spot: SpotRow, reports: ReportWithProfile[]): SpotComputed {
  const { occPct, recent } = computeOccupancy(reports);
  return {
    ...spot,
    occPct,
    reportCount: recent.length,
    lastReport: reports[0] ?? null,
    recentReports: reports.slice(0, 6),
  };
}

/** The last hour of reports for the given spots, newest first, with who filed them. */
async function getRecentReports(spotIds: string[]): Promise<Map<string, ReportWithProfile[]>> {
  const rows = await db()`
    select r.id, r.spot_id, r.user_id, r.status, r.created_at,
           case when p.id is null then null else json_build_object(
             'id', p.id, 'display_name', p.display_name, 'year', p.year,
             'major', p.major, 'avatar_color', p.avatar_color) end as profile
    from reports r
    left join profiles p on p.id = r.user_id
    where r.spot_id = any(${spotIds}) and r.created_at >= now() - interval '1 hour'
    order by r.created_at desc`;
  const bySpot = new Map<string, ReportWithProfile[]>();
  for (const row of rows) {
    const report = { ...row, created_at: toISO(row.created_at) } as ReportWithProfile;
    bySpot.set(report.spot_id, [...(bySpot.get(report.spot_id) ?? []), report]);
  }
  return bySpot;
}

async function addReports(spots: SpotRow[]): Promise<SpotComputed[]> {
  if (spots.length === 0) return [];
  const reports = await getRecentReports(spots.map((s) => s.id));
  return spots.map((s) => withReports(s, reports.get(s.id) ?? []));
}

/**
 * All spots, with occupancy computed from recent reports.
 *
 * `live` is false when the database gave us no spots and the built-in list is
 * being shown instead; reports, saving and booking cannot work in that state.
 */
export async function getSpotsComputed(): Promise<{ spots: SpotComputed[]; live: boolean }> {
  try {
    const spots = (await db()`select * from spots order by walk_min`) as SpotRow[];
    if (spots.length === 0) throw new Error("the spots table is empty");
    return { spots: await addReports(spots), live: true };
  } catch (error) {
    logFallback("spots", error);
    const builtIn = CAMPUS_SPOTS.map(withoutReports).sort((a, b) => a.walk_min - b.walk_min);
    return { spots: builtIn, live: false };
  }
}

export async function getSpotComputed(id: string): Promise<{
  spot: SpotComputed;
  rooms: RoomRow[];
  live: boolean;
} | null> {
  try {
    const [spots, rooms] = await Promise.all([
      db()`select * from spots where id = ${id}`,
      db()`select id, spot_id, name, floor, capacity from rooms where spot_id = ${id} order by name`,
    ]);
    const [spot] = await addReports(spots as SpotRow[]);
    return spot ? { spot, rooms: rooms as RoomRow[], live: true } : null;
  } catch (error) {
    const builtIn = CAMPUS_SPOTS.find((s) => s.id === id);
    if (!builtIn) return null;
    logFallback(`spot ${id}`, error);
    return {
      spot: withoutReports(builtIn),
      rooms: CAMPUS_ROOMS.filter((r) => r.spot_id === id),
      live: false,
    };
  }
}

/** When a spot's rooms are already taken, from now on. Says nothing about by whom. */
export async function getBusyPeriods(spotId: string): Promise<BusyPeriod[]> {
  const rows = await db()`
    select room_id, starts_at, ends_at from bookings
    where spot_id = ${spotId} and status = 'upcoming' and ends_at > now()`;
  return rows.map((r) => ({ room_id: r.room_id, starts_at: toISO(r.starts_at), ends_at: toISO(r.ends_at) }));
}

/** Counts of unique users who reported in the last hour (for greeting). */
export async function getActiveReporterCount(): Promise<number> {
  try {
    const [row] = await db()`
      select count(distinct coalesce(user_id, id))::int as count from reports
      where created_at >= now() - interval '1 hour'`;
    return row!.count;
  } catch {
    return 0; // getSpotsComputed logs the outage and the page says so.
  }
}

/** The person's profile, created from their email address the first time they sign in. */
export async function ensureProfile(user: CurrentUser): Promise<ProfileRow> {
  const name = user.email.split("@")[0]!;
  await db()`insert into profiles (id, display_name) values (${user.id}, ${name}) on conflict (id) do nothing`;
  const [profile] = await db()`
    select id, display_name, year, major, avatar_color from profiles where id = ${user.id}`;
  return profile as ProfileRow;
}

/** Null when signed out, and also when the database is down, so the map still opens. */
export const getMyProfile = cache(async (): Promise<ProfileRow | null> => {
  const user = await getCurrentUser();
  if (!user) return null;
  try {
    return await ensureProfile(user);
  } catch (error) {
    console.error("[profile] could not be read:", error);
    return null;
  }
});

export async function getMyReportCount(): Promise<number> {
  const user = await getCurrentUser();
  if (!user) return 0;
  const [row] = await db()`
    select count(*)::int as count from reports
    where user_id = ${user.id} and created_at >= now() - interval '7 days'`;
  return row!.count;
}

export type BookingWithSpot = {
  id: string;
  starts_at: string;
  duration_min: number;
  status: "upcoming" | "past" | "cancelled";
  spot: { id: string; name: string; initial: string; walk_min: number };
  room: { id: string; name: string; floor: string; capacity: number };
};

export async function getMyBookings(): Promise<BookingWithSpot[]> {
  const user = await getCurrentUser();
  if (!user) return [];
  const rows = await db()`
    select b.id, b.starts_at, b.status,
           (extract(epoch from b.ends_at - b.starts_at) / 60)::int as duration_min,
           json_build_object('id', s.id, 'name', s.name, 'initial', s.initial, 'walk_min', s.walk_min) as spot,
           json_build_object('id', r.id, 'name', r.name, 'floor', r.floor, 'capacity', r.capacity) as room
    from bookings b
    join spots s on s.id = b.spot_id
    join rooms r on r.id = b.room_id
    where b.user_id = ${user.id}
    order by b.starts_at desc`;
  return rows.map((b) => ({ ...b, starts_at: toISO(b.starts_at) }) as BookingWithSpot);
}

export async function getMySavedSpots(): Promise<SpotComputed[]> {
  const user = await getCurrentUser();
  if (!user) return [];
  const spots = await db()`
    select s.* from saved_spots v join spots s on s.id = v.spot_id
    where v.user_id = ${user.id}
    order by v.created_at desc`;
  return addReports(spots as SpotRow[]);
}

export async function isSpotSaved(spotId: string): Promise<boolean> {
  const user = await getCurrentUser();
  if (!user) return false;
  try {
    const rows = await db()`select 1 from saved_spots where user_id = ${user.id} and spot_id = ${spotId}`;
    return rows.length > 0;
  } catch {
    return false; // getSpotComputed logs the outage and the heart is hidden.
  }
}
