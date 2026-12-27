# Database

StudySpot runs on Neon: Postgres for the data and Neon Auth for sign-in. The
Neon project is called `studyspot`.

The schema is in version control because the first database, on Supabase, was
built by hand and lost when its project was deleted. Without a database the site
still opens, showing the six buildings in `src/lib/campus.ts`.

## Rebuilding from nothing

1. Create a Neon project and switch on Auth (Better Auth) for its database.
2. Create the tables and fill in the buildings. The connection string is the
   database owner's, from **Connect** in the Neon console. Both files are safe to
   run twice.

   ```bash
   export DATABASE_OWNER_URL='postgresql://neondb_owner:...@<host>/neondb?sslmode=require'
   pnpm db:push
   ```

3. Create a role for the app that can read and write rows but not change tables.
4. Set these in Vercel and in `.env.local`:

   | Name | Value |
   | --- | --- |
   | `DATABASE_URL` | The app role's connection string |
   | `NEON_AUTH_BASE_URL` | The Auth URL from the Neon console |
   | `NEON_AUTH_COOKIE_SECRET` | 32 or more random characters: `openssl rand -base64 32` |

5. In Neon's Auth settings, add the live site's address as a trusted domain.

## Sign-in

People type their email and get a 6-digit code. Neon sends it from its shared
address, `auth@mail.myneon.app`, which is free but limited in how many it sends.
If codes start arriving late, connect an email provider in Neon's Auth settings.

## Who can see what

The browser never talks to the database. `src/lib/queries.ts` and
`src/app/app/actions.ts` decide who sees or changes a row:

| Table | Signed out | Signed in |
| --- | --- | --- |
| `spots`, `rooms` | read | read |
| `reports` | read, and add with no name | read, add as self |
| `profiles` | seen next to a report | same, and edit own |
| `bookings` | none | own only; others see only that a time is taken |
| `saved_spots` | none | own only |

Neon's Data API must stay off. Turning it on would open these tables to the
browser, and they have no row-level security.

## What is seeded, and what is not

`seed.sql` adds six real Virginia Tech buildings and their group rooms, but no
reports. How busy a place is comes only from people tapping Open, Filling or
Full in the last 45 minutes, so an empty database says "No recent reports".
