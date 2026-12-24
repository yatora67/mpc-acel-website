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

- The site is one computer. Each section belongs to a real part: monitor (About), processor (officers), memory (what we do), network card (News), Wi-Fi antenna (Connect with us), graphics card (Shop), storage drive (files), USB port (joining). Scrolling does not move the page: it moves the camera from part to part, and each part's content appears in place (`src/lib/navigate.ts`). The programs on the monitor open the part that runs them. Each part idles until the visitor reaches it, does its real job, then keeps running (`awake` in `src/lib/machine.ts`): the processor takes officers one at a time, memory fills stick by stick and holds, the network card's lights show the real request for news, the antenna sends one signal line to each way to reach us, the graphics card is the way into the showroom, the drive lights when a file is pointed at, and plugging in the USB stick wakes the whole computer. One light and a live wire join each part to its words (`traveller` in `src/lib/parts.ts`, `point` in `src/lib/machine.ts`). `src/lib/sections.ts` is the one list of sections in travel order; refer to sections by name, never by number. Show the connection this way; do not add sentences that explain it.
- Neo-Swiss page elements: 12-column grid, left aligned, Sofia Sans for text and Sofia Sans Semi Condensed for headings, flat blocks, no rounded corners, shadows or gradients. Realistic materials belong only to the 3D computer, its classroom and the officer modules rendered from it.
- Colors: the blues of the logo and a blue-tinted white. No pure white, green or gold.
- The computer stands in a classroom in Marikina and shows the real time and weather there (`src/lib/sky.ts`). Preview any moment with `?time=17:45&weather=61`.
- Connect with us shows only the organization's own pages and email (`connect` in `src/lib/content.ts`), never an officer's personal profile.
- The shop is a showroom at `/shop`, entered through the graphics card with "Shop Now". Its items are in `src/lib/shop.ts`; the owner has approved an org shirt and a lanyard, both still "soon". No other items, and no prices, pictures, dates, order links or prints on the models until the owner gives them. Keep "Coming Soon" on that page only.
- The way to `/about` goes through the monitor: the About window fills the glass (`data-pass`), the camera flies through it (`through` in `src/lib/machine.ts`) and one line of light uncovers the page on the same ink. The way back is the same in reverse, and can turn round at any moment. No blank picture, no second startup, no waiting; the computer sleeps while the page is open.
- The two holograms on `/about` are drawn by `model/campus.py` from the owner's photos; the statue faces the way it does there. They stand still and come apart only when pointed at, tapped or chosen with the keyboard (`src/lib/hologram.ts`), and nothing is drawn while they rest. Particles fade before they reach any words. With reduced motion or without WebGL the same pictures stay as they are.
- Arrows, not a row of names, change what stands on the display. Try the shop with 1, 2 and 24 made-up items (`npm run dev`, then `/shop?shop=24`); the made-up ones must never reach the real site.
- A phone is used upright. On its side a black screen asks to turn it (`src/upright.html`, put first in every public page by `vite.config.ts`; not in `/admin`). It cannot be closed and shows for phones only: never for a tablet, a computer, a small window, a zoomed browser or an open keyboard, and in doubt not at all. While it is there `<html>` has `data-turned`, no listener on the page hears of the new size, and all that draws waits (`src/lib/upright.ts`). Anything new that draws in a loop or measures the window must ask `turned()` too, so that upright again everything is where it was.
- A tablet works both ways, also beside another app. In a wide window the words stand left and the computer right of them, in an upright one below (`beside` in `src/lib/opening.ts`). The window decides, never the name or the touch screen of a device. Turning it keeps the part, how far through it, the power, the menu, the focus and what was selected: check 768×1024 and 820×1180 both ways.
- On phones the visible screen is smaller than the 3D picture, which reaches behind the browser bars. Place things by what is visible (`100svh`), never by a percentage of the picture.
- Between the graphics card and the showroom one set of lines (`src/lib/circuit.ts`) is drawn by both scenes. Change it there, or the hand-over shows a cut. Only one of the two scenes may run at a time.
- The classroom is decorated for holidays and school days by the date in Marikina (`src/lib/holidays.ts`). Preview one with `?theme=christmas`. Decorations use the same blues and whites and the warm light of the desk lamp, never a new colour for the page. They load after the first picture.
- The guide (`src/components/Guide.tsx`) shows once, on the first screen of a first visit, and again from "Guide" in the menu. At most three steps of a few words, each beside the real thing; it never blocks. How to move is told on the monitor (`Cue.tsx`), so never tell it twice. To see it again: `localStorage.removeItem("guide")`.
- On a touch screen `:hover` sticks to what was tapped last: put hover styles in `@media (hover: hover)` and give everything that can be pressed an `:active` style.
- While the window changes size the camera keeps its stop (`halt` in `src/lib/machine.ts`), never a distance in pixels: some sections find their new length a moment later. Check quick zooming at Connect and Officers.
- Zooming the browser only changes the size of the window, so the text grows with a large window and stops growing in a very small one (`html` in `src/styles.css`). Give sizes in `rem`, `vw`, `svh` or `cqw`, never in `px`, and multiply distances in code by `unit` (`src/lib/opening.ts`). Check 33% and 300% zoom, also changed while the page is open.
- The ACEL name appears once on the computer. Do not add more.
- Use the color variables at the top of `src/styles.css`.
- Text people need to read is normal page text, never part of the 3D model. Every section shows its full content.
- The desktop on the monitor is one design on every screen, only scaled (`cqw` in `src/styles.css`): dark windows on a grid, as the owner chose. A phone only starts with the logic gate closed, which leaves room for larger programs; do not move or hide anything else there. `paintDesktop` in `src/lib/machine.ts` draws a copy: change both.
- On and off is a real state (`ran` in `src/lib/machine.ts`), not a place on the page: the power button says what it will do. While the computer starts, shuts down or flies, `busy` and `lock` keep everything on it from being pressed or reached with Tab.
- The menu has one sequence, told by `data-menu` on `<html>`: opening, open, closing (or `leaving` towards a chosen part), then nothing. The dialog, camera, dark layers, page and scroll lock follow it, and it moves on when the camera reports that it has arrived (`settled` in `src/lib/menu.ts`), never after a set time. Do not add a delay anywhere in it. The words of the page come back last, so they never stand on a moving computer.
- With room (`roomy` in `src/lib/menu.ts`) the menu is the whole computer with wires. Anywhere smaller it is a solid panel, and the camera holds still behind it (`data-solid`). Neither changes whether the computer is on. The 3D keeps drawing until the panel is completely down and rests only then; pausing it earlier leaves out a picture.
- Outside the menu a press on a part of the computer first shows where it leads and only the next one goes there. The power button acts at once.
- `src/lib/journey.ts` holds the camera stops. Change that first when a view looks wrong.
- `src/lib/opening.ts` alone decides the first view, for the 3D scene and for the loading lines in `index.html`; do not position either of them anywhere else. The parts of `index.html` between markers are written by `node model/outline.mjs`: run it after changing `opening.ts` or the first words in `src/App.tsx`. Then load the page slowly and check that nothing jumps when the 3D appears, also after turning a phone.
- The calendar marks the date of every post in News. A post about an event gets the date of the event.
- Ones and zeros run down the monitor, and only the monitor, when it starts and when it shuts down (`binary` in `src/lib/machine.ts`).
- When a script or stylesheet does not arrive, the first script in `index.html` and `shop/index.html` loads the page again, twice at most. Keep it before every other file.
- While loading, the lines of the whole computer are drawn at once and Power on is hidden (its place is kept); it appears when the computer can be switched on.
- Power on and Turn off work where the visitor is; the camera does not move for them. The computer stays on, also back at the first screen, until it is turned off. Travelling past the power button turns it on too. The camera only stops at that button while the computer is off (`direct`).
- The title stands one word above the other on every screen, so the coloured letters read ACEL downwards.
- While a window is dragged the camera holds still (`dragging`); otherwise the text on the monitor shimmers.
- Nothing on the monitor opens over the page: a day of the calendar makes its window fill the monitor (`full` in `src/components/Desktop.tsx`). "More" is the one exception the owner made: it leads to a page of its own, `/about`; `/#about` stays the monitor. Texts about the organization come from `src/lib/content.ts`; add a history or a mission only when the owner gives the words.
- The first heading types itself once while the page loads (last script in `index.html`). Its letters are only hidden, never missing, because the first view is measured from them.
- The computer is built and lit by the scripts in `model/`. Do not edit `public/model` by hand; see "The 3D computer" in the README.
- The case has quiet lights in one blue, that of the letters of ACEL, when the computer is on (`src/lib/lights.ts`). Running colours were tried and the owner did not want them. Off, none of them is drawn.
- Keep it light: `draw` in `src/lib/machine.ts` runs on every frame. Use `tell` to set styles there. Draw the blurred room (`backdrop`) completely on every frame: redrawing it less often, or in pieces, was tried and shows as stutter and flicker as soon as the camera moves. The dark areas behind text are separate layers (`.shade`) that fade; never move one layer from side to side.
- Check three modes: wide screen, phone, and reduced motion (no camera travel, officers in a grid).
- Keep keyboard use working: Tab reaches each card and its Details key. Pressing a card selects and enlarges it; only Details turns it, and Escape goes back one step at a time. Every card works, also when its details are still to be announced.

`README.md` explains how to run the project, where files are and how to give someone access.
