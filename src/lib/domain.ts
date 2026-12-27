/* Domain helpers shared across the app — no React, no database. */

export type ReportStatus = "open" | "fill" | "full";

export type SpotAmenities = {
  quiet: boolean;
  outlets: boolean;
  wifi: boolean;
  group: boolean;
};

export type Pos = { x: number; y: number };

export type SpotRow = {
  id: string;
  name: string;
  type: string;
  initial: string;
  walk_min: number;
  hours: string;
  open_now: boolean;
  description: string;
  amenities: SpotAmenities;
  pos: Pos;
  has_group_rooms: boolean;
};

export type RoomRow = {
  id: string;
  spot_id: string;
  name: string;
  capacity: number;
  floor: string;
};

export type ReportRow = {
  id: string;
  spot_id: string;
  user_id: string | null;
  status: ReportStatus;
  created_at: string;
};

export type ProfileRow = {
  id: string;
  display_name: string;
  year: string | null;
  major: string | null;
  avatar_color: string;
};

export type ReportWithProfile = ReportRow & { profile: ProfileRow | null };

export type SpotComputed = SpotRow & {
  occPct: number | null;
  reportCount: number;
  lastReport: ReportWithProfile | null;
  recentReports: ReportWithProfile[];
};

const STATUS_SCORE: Record<ReportStatus, number> = { open: 18, fill: 55, full: 88 };
export const REPORT_WINDOW_MIN = 45;

/**
 * Recency-weighted average of recent reports.
 * Reports older than REPORT_WINDOW_MIN are dropped.
 */
export function computeOccupancy(reports: ReportRow[], now: Date = new Date()): {
  occPct: number | null;
  recent: ReportRow[];
} {
  const recent = reports.filter((r) => minsBetween(r.created_at, now) < REPORT_WINDOW_MIN);
  // Null, not a number. This used to return 30, which rendered as a confident
  // "30% full" for a spot nobody had reported on — a hardcoded percentage in a
  // product whose README promises there are none. A spot with no recent reports
  // has no known occupancy, and the interface now says so.
  if (recent.length === 0) return { occPct: null, recent };
  let totalW = 0;
  let totalScore = 0;
  for (const r of recent) {
    const mins = minsBetween(r.created_at, now);
    const w = Math.max(0.3, 1 - mins / REPORT_WINDOW_MIN);
    totalScore += STATUS_SCORE[r.status] * w;
    totalW += w;
  }
  return { occPct: Math.round(totalScore / totalW), recent };
}

export function minsBetween(iso: string, now: Date = new Date()): number {
  const t = new Date(iso).getTime();
  return Math.max(0, (now.getTime() - t) / 60_000);
}

export function relTime(iso: string, now: Date = new Date()): string {
  const m = minsBetween(iso, now);
  if (m < 1) return "just now";
  if (m < 60) return `${Math.round(m)} min ago`;
  if (m < 60 * 24) return `${Math.round(m / 60)}h ago`;
  return `${Math.round(m / 60 / 24)}d ago`;
}

/**
 * The four states a spot can be in, including the one that used to be missing.
 *
 * `unknown` exists because a spot nobody has reported on in the last 45 minutes
 * has no occupancy, and the previous code answered that question with the
 * number 30. Every caller now has to decide what to show when nothing is known,
 * which is the point.
 */
export type OccClass = "open" | "fill" | "full" | "unknown";

export function occClass(p: number | null): OccClass {
  if (p === null) return "unknown";
  if (p < 40) return "open";
  if (p < 75) return "fill";
  return "full";
}

export function occLabel(p: number | null): string {
  if (p === null) return "No recent reports";
  if (p < 40) return "Open";
  if (p < 75) return "Filling up";
  return "Full";
}

export function statusLabel(s: ReportStatus): string {
  return s === "open" ? "Open" : s === "fill" ? "Filling" : "Full";
}

export type Filter = "all" | "quiet" | "outlets" | "wifi" | "open";
export const FILTER_LABELS: Record<Filter, string> = {
  all: "All",
  quiet: "Quiet",
  outlets: "Outlets",
  wifi: "WiFi",
  open: "Open Now",
};

export function spotPasses(spot: SpotComputed, filters: Set<Filter>): boolean {
  if (filters.size === 0) return true;
  for (const f of filters) {
    if (f === "all") continue;
    if (f === "quiet" && !spot.amenities.quiet) return false;
    if (f === "outlets" && !spot.amenities.outlets) return false;
    if (f === "wifi" && !spot.amenities.wifi) return false;
    // A spot with no reports is not excluded by the "open" filter: unknown is
    // not the same as full, and hiding it would quietly narrow the map.
    if (f === "open" && (!spot.open_now || (spot.occPct !== null && spot.occPct >= 95))) return false;
  }
  return true;
}

/** Rooms are on campus, so every booking time is Blacksburg time, wherever the server runs. */
const CAMPUS_TIME_ZONE = "America/New_York";

const SLOT_TIMES: [hour: number, minute: number][] = [
  [13, 0],
  [13, 30],
  [14, 0],
  [14, 30],
  [15, 0],
  [15, 30],
  [16, 0],
  [16, 30],
  [17, 0],
  [17, 30],
  [18, 0],
  [19, 0],
];

export type BookingSlot = { startsAt: string; label: string };
export type BusyPeriod = { room_id: string; starts_at: string; ends_at: string };

const campusParts = new Intl.DateTimeFormat("en-US", {
  timeZone: CAMPUS_TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
});

function partsOnCampus(at: Date) {
  const parts = Object.fromEntries(campusParts.formatToParts(at).map((p) => [p.type, Number(p.value)]));
  return {
    year: parts.year!,
    month: parts.month!,
    day: parts.day!,
    hour: parts.hour!,
    minute: parts.minute!,
  };
}

/** The instant at which campus clocks read the given time, `dayOffset` days after `now`. */
function campusTime(now: Date, dayOffset: number, hour: number, minute: number): Date {
  const today = partsOnCampus(now);
  const wanted = Date.UTC(today.year, today.month - 1, today.day + dayOffset, hour, minute);
  const shown = partsOnCampus(new Date(wanted));
  const offset = Date.UTC(shown.year, shown.month - 1, shown.day, shown.hour, shown.minute) - wanted;
  return new Date(wanted - offset);
}

/** Start times that can still be booked today, or tomorrow's once today's have all passed. */
export function bookingSlots(now: Date = new Date()): BookingSlot[] {
  for (const dayOffset of [0, 1]) {
    const slots = SLOT_TIMES.map(([h, m]) => campusTime(now, dayOffset, h, m)).filter((t) => t > now);
    if (slots.length > 0) {
      return slots.map((t) => ({ startsAt: t.toISOString(), label: formatHHMMAmPm(t.toISOString()) }));
    }
  }
  return [];
}

export function overlaps(busy: BusyPeriod, startsAt: string, durationMin: number): boolean {
  const start = new Date(startsAt).getTime();
  const end = start + durationMin * 60_000;
  return start < new Date(busy.ends_at).getTime() && end > new Date(busy.starts_at).getTime();
}

export function formatHHMMAmPm(iso: string): string {
  return new Date(iso)
    .toLocaleTimeString("en-US", { timeZone: CAMPUS_TIME_ZONE, hour: "numeric", minute: "2-digit" })
    .replace(/\s/g, " ");
}

/** "Today", "Tomorrow" or a date such as "Jan 12", by the campus calendar. */
export function formatDay(iso: string, now: Date = new Date()): string {
  const day = (at: Date) => at.toLocaleDateString("en-US", { timeZone: CAMPUS_TIME_ZONE, month: "short", day: "numeric" });
  const shown = day(new Date(iso));
  if (shown === day(now)) return "Today";
  if (shown === day(campusTime(now, 1, 12, 0))) return "Tomorrow";
  return shown;
}
