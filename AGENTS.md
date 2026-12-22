# Working on the MPC - ACEL website

Two people build this site, each with their own AI tool. These rules keep the work from colliding.

## Making a change

The site has not launched yet, so both of you push straight to `main` to see changes live quickly. Every push goes live at https://mpc-acel-website.vercel.app in about a minute.

1. Pull the latest `main` before you start.
2. Do one task at a time. Do not reformat, rename or refactor code the task does not need.
3. Run `npm run build`. It checks types and builds the site. If it fails, do not push.
4. Look at the change in a browser, about 1440px wide and 390px wide. If you could not, say so.
5. Commit, run `git pull --rebase`, build again if that brought in new work, then push. Never force-push. If there is a conflict you are unsure about, stop and ask.
6. Open the live site and check it. If it broke, use `git revert` on the commit and push that.

Both people, and their AI tools, may push, pull and merge without asking the other first. For anything large or risky (a redesign, new packages, sign in), use a branch and a pull request so the Vercel preview can be checked. Merge it yourself once the build passes and the preview works; no approval is needed.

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
