import type { RoomRow, SpotRow } from "@/lib/domain";

/**
 * The same buildings and rooms as supabase/seed.sql, shipped with the app.
 *
 * Used only when the database cannot supply them. The database has been deleted
 * once already, and the site then showed "0 spots" with no error anywhere. The
 * buildings do not change from minute to minute, so losing the database should
 * cost the live reports, not the whole map. Keep this in step with seed.sql.
 */
export const CAMPUS_SPOTS: SpotRow[] = [
  {
    id: "newman",
    name: "Newman Library",
    type: "Library",
    initial: "N",
    walk_min: 4,
    hours: "24 hours during term",
    open_now: true,
    description: "The main library. Silent floors upstairs, louder collaboration space on the ground floor, and the group rooms book out fastest in the week before finals.",
    amenities: { quiet: true, outlets: true, wifi: true, group: true },
    pos: { x: 79.7, y: 22.6 },
    has_group_rooms: true,
  },
  {
    id: "squires",
    name: "Squires Student Center",
    type: "Student Center",
    initial: "S",
    walk_min: 6,
    hours: "7am - 12am",
    open_now: true,
    description: "Tables around the food court and quieter corners on the upper floors. Busy at lunch, and one of the few places open late that is not a library.",
    amenities: { quiet: false, outlets: true, wifi: true, group: true },
    pos: { x: 51.7, y: 16.4 },
    has_group_rooms: true,
  },
  {
    id: "torgersen",
    name: "Torgersen Hall",
    type: "Academic Building",
    initial: "T",
    walk_min: 3,
    hours: "7am - 11pm",
    open_now: true,
    description: "The bridge over Alumni Mall has the best natural light on campus and a row of tables along the glass. Outlets are scarce at the window seats.",
    amenities: { quiet: true, outlets: false, wifi: true, group: true },
    pos: { x: 82.9, y: 66.0 },
    has_group_rooms: true,
  },
  {
    id: "goodwin",
    name: "Goodwin Hall",
    type: "Engineering Building",
    initial: "G",
    walk_min: 9,
    hours: "7am - 10pm",
    open_now: true,
    description: "Engineering building with open study areas on most floors. Further from the Drillfield than it looks, and usually the quietest of the six.",
    amenities: { quiet: true, outlets: true, wifi: true, group: true },
    pos: { x: 18.1, y: 65.2 },
    has_group_rooms: true,
  },
  {
    id: "mcbryde",
    name: "McBryde Hall",
    type: "Academic Building",
    initial: "M",
    walk_min: 5,
    hours: "7am - 10pm",
    open_now: true,
    description: "Lecture halls that sit empty between classes, plus a handful of tables in the atrium. Good for an hour between lectures, poor for a whole afternoon.",
    amenities: { quiet: false, outlets: true, wifi: true, group: false },
    pos: { x: 50.7, y: 84.8 },
    has_group_rooms: false,
  },
  {
    id: "surge",
    name: "Surge Space Building",
    type: "Study Space",
    initial: "U",
    walk_min: 11,
    hours: "8am - 8pm",
    open_now: true,
    description: "Overflow space at the edge of campus. Rarely full, rarely lively, and the walk is the price of a table you can count on.",
    amenities: { quiet: true, outlets: true, wifi: true, group: false },
    pos: { x: 16.8, y: 21.2 },
    has_group_rooms: false,
  },
];

export const CAMPUS_ROOMS: RoomRow[] = [
  { id: "newman-201", spot_id: "newman", name: "Study Room 201", floor: "2nd floor", capacity: 6 },
  { id: "newman-202", spot_id: "newman", name: "Study Room 202", floor: "2nd floor", capacity: 6 },
  { id: "newman-310", spot_id: "newman", name: "Study Room 310", floor: "3rd floor", capacity: 4 },
  { id: "newman-402", spot_id: "newman", name: "Study Room 402", floor: "4th floor", capacity: 8 },
  { id: "squires-236", spot_id: "squires", name: "Meeting Room 236", floor: "2nd floor", capacity: 8 },
  { id: "squires-244", spot_id: "squires", name: "Meeting Room 244", floor: "2nd floor", capacity: 4 },
  { id: "torgersen-101", spot_id: "torgersen", name: "Group Room 1010", floor: "1st floor", capacity: 6 },
  { id: "torgersen-320", spot_id: "torgersen", name: "Bridge Room 3200", floor: "3rd floor", capacity: 4 },
  { id: "goodwin-135", spot_id: "goodwin", name: "Team Room 135", floor: "1st floor", capacity: 6 },
  { id: "goodwin-270", spot_id: "goodwin", name: "Team Room 270", floor: "2nd floor", capacity: 4 },
];
