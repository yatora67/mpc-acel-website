# Working on the MPC - ACEL website

Two people build this site, each with their own AI tool. These rules keep the work from colliding.

## Before you change anything

- Never push to `main`. Every push to it goes live at https://mpc-acel-website.vercel.app.
- Start from the latest `main`, on a new branch named after the task, such as `change-hero-text`.
- Do one task per branch. Do not reformat, rename or refactor code the task does not need.

## Before you open a pull request

- Run `npm run build`. It checks types and builds the site, and it must pass.
- Look at the change in a browser, about 1440px wide and 390px wide. If you could not, say so in the pull request.
- Say in plain words what changed and how to check it. The other person reviews before merging.

## The database is live

- `npm run dev` uses the same Supabase database as the real site. Anything saved in `/admin/` is public at once, so never save test data there.
- Do not change tables, access rules or storage without the owner's agreement. Add a new numbered file to `supabase/migrations`; never edit one that has already been applied.
- The key in `src/lib/config.ts` is the publishable one and is safe to commit. Never commit a `secret` or `service_role` key, a password or a `.env` file. This repository is public.
- Do not put officers' personal details in the code. They belong in the database, entered by the officers.

## Design

- Neo-Swiss: 12-column grid, left aligned, one typeface (Archivo) at normal width, no rounded corners, shadows or gradients.
- Use the color variables at the top of `src/styles.css`. In the blue sections, gold marks where the signal has reached.
- The signal line has to stay connected from one section to the next. `from` and `to` on each `Trace` must match its neighbors.
- `Officers.tsx` has three layouts: sideways on desktop, a swipe row on small screens, and a grid for people who turn off motion. Check all three when you change it.
- Keep keyboard use working: Tab reaches each card, Enter flips it, Escape flips it back.

`README.md` explains how to run the project, where files are and how to give someone access.
