# MPC - ACEL website

Vite, React and Three.js, with GSAP for the scrolling and Supabase (PostgreSQL) for officers, announcements, photos and sign in.

## Run it

You need [Node.js](https://nodejs.org) 22 or newer.

    npm install
    npm run dev

- Site: http://localhost:5173
- Officer sign in: http://localhost:5173/admin/

Your local copy uses the same database as the live site, so edits you save are real.

## Give someone access

1. In Supabase, open **Authentication > Users > Add user > Create new user**. Enter their email and a temporary password, and leave "Auto Confirm User" on.
2. On the site, sign in at `/admin/` as an admin. Under **Who can edit**, add the same email and choose their card.
3. Send them the temporary password privately. They can change it at the bottom of `/admin/`.

Officers can change only their own card. Admins can change everything. To hand over to the next batch, remove the old emails and add the new ones.

### The first admin

Create the user as in step 1, then run this once in Supabase's **SQL Editor** with the right email, in lower case:

    insert into public.access (email, is_admin) values ('you@example.com', true);

In **Authentication > Sign In / Providers**, turn off "Allow new users to sign up", and keep "Confirm email" on.

## Where things are

- `src/lib/content.ts`: the fixed wording and contact links
- `src/components/Officers.tsx`: the sideways section
- `src/components/OfficerCard.tsx`: one flipping card
- `src/components/Trace.tsx`: the signal line between sections
- `src/components/Hero.tsx`: homepage links for each computer part
- `src/lib/workstation.ts` and `src/lib/hardware.ts`: Three.js study room and scroll animation
- `src/admin`: the officer sign in and editing page
- `supabase/migrations`: the database tables and the rules on who can change what
