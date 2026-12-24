# MPC - ACEL website

Vite, React and Three.js, with GSAP for the scrolling and Supabase (PostgreSQL) for officers, announcements, photos and sign in.

## Run it

You need [Node.js](https://nodejs.org) 22.18 or newer.

    npm install
    npm run dev

- Site: http://localhost:5173
- Officer sign in: http://localhost:5173/admin/ (not linked from the site; officers open the address themselves)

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

- `src/lib/content.ts`: the fixed wording, and the Facebook, Discord and email in Connect with us
- `src/App.tsx`: the page and its sections
- `src/lib/sections.ts`: the list of sections in travel order, and the part each one lives in
- `src/Root.tsx`: the three pages, `/`, `/shop` and `/about`, and the way between them
- `about/index.html`, `src/components/AboutPage.tsx`: the words of the About page, taken from `src/lib/content.ts`. They are in both files, so the page also works when its code cannot load: change both
- `src/lib/hologram.ts`: the particles of its two pictures
- `shop/index.html`, `src/components/ShopPage.tsx`: the words and links of the shop page. They are in both files, so the page also works when its code cannot load
- `src/lib/showroom.ts`: the showroom behind the shop page, loaded only when someone goes there
- `src/lib/shop.ts`: **the merch**. One entry for each item: name, kind, stock, price, pictures, sizes and order link
- `src/components/Goods.tsx`: the list below the showroom, with its filter and "Sort by". It appears as soon as one item can be bought
- `src/lib/lights.ts`: the blue lights inside the case, and the light they throw on the parts
- `src/lib/circuit.ts`: the lines that lead from the graphics card into the showroom
- `src/components/PartsMenu.tsx`: the menu, which labels the parts of the whole computer, or is a plain list on a small screen
- `src/lib/menu.ts`: how the menu opens and closes, together with the camera, and its step in the browser's history
- `src/components/Guide.tsx`: the short guide of a first visit, also under "Guide" in the menu
- `src/components/Desktop.tsx`: the desktop on the monitor. Each program opens the part that runs it. The computer and the phone show the same design; `paintDesktop` in `src/lib/machine.ts` draws a copy of it for when the monitor is seen from afar, so change both
- `src/lib/parts.ts`: the clickable parts and the lights that run along the board. Move a part in `model/computer.py` and its box here must move too
- `src/lib/machine.ts`, `paintScreens`: the startup on the monitor (logo, turning dots, desktop)
- `src/components/Officers.tsx` and `OfficerCard.tsx`: the sideways officers and their flipping cards
- `src/lib/journey.ts`: where the camera stops for each section
- `src/lib/navigate.ts`: turns scrolling into travel between the parts, one stop for each push, swipe or key press
- `src/lib/push.ts`: tells one push of a mouse wheel or touchpad from the next
- `src/lib/opening.ts`: where the camera stands on the first screen, worked out from the real size of the screen and the words. The 3D scene and the loading screen both use it, so the lines lie exactly where the computer appears
- `index.html`: the first words of the page and the loading screen, which draws the computer in lines as its files arrive, and "Continue without 3D" after 8 seconds
- `model/outline.mjs`: puts those words (from `src/App.tsx`), the lines and a copy of `opening.ts` into `index.html`. Run `node model/outline.mjs` when one of them or the size of the computer changes; `npm run build` stops when it was forgotten
- `src/upright.html`, `src/lib/upright.ts`: the black screen that asks to turn a phone upright, and how the rest of the page waits for it
- `src/lib/plain.ts`: the ordinary scrolling page, used with reduced motion and without 3D
- `src/lib/sky.ts`: the real time and weather in Marikina, from [Open-Meteo](https://open-meteo.com) (free for non-commercial use, no key)
- `src/lib/holidays.ts`: when each decoration is up, and the days the calendar names. Change a date here
- `src/lib/decor.ts`: puts the decorations into the classroom
- `src/lib/machine.ts`: loads the computer, moves the camera, runs the screens and lights
- `model/`: the scripts that build and light the computer and the classroom
- `.claude/skills/impeccable`: a design review skill for Claude Code (Apache 2.0)
- `src/admin`: the officer sign in and editing page. Everything that waits for the server goes through `useJob` in `job.tsx`, which shows it and ignores a second press
- `vercel.json`: what the server adds to each answer: `/admin` stays out of search results and may only talk to our own database. When the Supabase address in `src/lib/config.ts` changes, change it here too, or nobody can sign in. Do not add long caching for `/assets`: Vercel puts it on missing files too, and one missed file would stay missing for that visitor
- `supabase/migrations`: the database tables and the rules on who can change what

## The 3D computer

The model is made by code in Blender, and its soft light is rendered in advance into images, so phones only have to show it. You need this only to change the model itself. With Python 3.13:

    cd model
    pip install bpy==5.3.1 pillow numpy
    python surfaces.py
    python officer.py
    python computer.py out
    python heal.py out
    python pack.py out
    python computer.py out --reflections

The first command after the install takes hours. To change only the shape of the moving parts (fans, USB stick, Wi-Fi antenna), run `BAKE=export python computer.py out` and pack `out/computer.glb` alone; the light on everything else stays valid. For a quick look, use `python computer.py out --draft`, which renders still pictures instead. `Archivo-Bold.ttf` is under the SIL Open Font License.

The showroom is a separate, smaller model. `shirt.py` drapes a blank T-shirt over a body as real cloth; `lanyard.py` makes a blank lanyard; `showroom.py` builds and lights the room:

    python showroom.py out
    python lanyard.py out
    python showroom.py out --picture
    python pack_shop.py out

The first takes about half an hour; `--picture` renders the still picture for visitors without 3D.

After changing the logo, draw its lines for the loading screen again (needs numpy, pillow and contourpy):

    python logo.py

The two holograms of the About page are made from the photos in `model/campus` (needs numpy, pillow and scipy):

    python campus.py

The holiday decorations take a minute:

    python holidays.py out
    python pack_holidays.py out

To add one, write a function in `holidays.py`, add its name to `THEMES` and `pack_holidays.py`, and give it dates in `src/lib/holidays.ts`.
