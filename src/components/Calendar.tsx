import { useEffect, useRef, useState } from "react";
import type { Announcement } from "../lib/content";
import { dayName } from "../lib/holidays";

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date());
const add = (iso: string, days: number) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); };
const say = (iso: string, how: Intl.DateTimeFormatOptions) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en", { timeZone: "UTC", ...how });
const holiday = (iso: string) => dayName(+iso.slice(5, 7), +iso.slice(8));

type Props = { open: boolean; /** The day to begin with, instead of today. */ at?: string; close: () => void; /** The posts of News: each belongs to its date. */ events: Announcement[] | null; failed: boolean };

/** A month in Marikina. Days with something posted for them are marked, and pressing a day shows it. */
export default function Calendar({ open, at, close, events, failed }: Props) {
  const box = useRef<HTMLDialogElement>(null), grid = useRef<HTMLOListElement>(null), follow = useRef(false);
  const [day, setDay] = useState(today);
  useEffect(() => {
    const d = box.current!;
    if (open && !d.open) { setDay(at ?? today()); d.showModal(); }
    if (!open && d.open) d.close();
  }, [open]);
  useEffect(() => { if (follow.current) grid.current!.querySelector<HTMLElement>("[tabindex='0']")?.focus(); follow.current = false; }, [day]);
  const now = today(), first = `${day.slice(0, 8)}01`, days = new Date(Date.UTC(+day.slice(0, 4), +day.slice(5, 7), 0)).getUTCDate();
  const on = (iso: string) => events?.filter((e) => e.date === iso) ?? [];
  const shown = on(day), next = events?.filter((e) => e.date > now).sort((a, b) => a.date.localeCompare(b.date))[0];
  /** The same day of another month, or its last one. */
  const turn = (by: number) => {
    const to = new Date(Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1 + by, 1)), last = new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth() + 1, 0)).getUTCDate();
    to.setUTCDate(Math.min(+day.slice(8), last)); const iso = to.toISOString().slice(0, 10);
    setDay(iso.slice(0, 7) === now.slice(0, 7) ? now : iso);
  };
  const keys = (e: React.KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (by) { e.preventDefault(); follow.current = true; setDay(add(day, by)); }
  };
  return (
    <dialog ref={box} className="dates" aria-label="Calendar" onClose={close} onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div>
        <header>
          <button type="button" className="round" aria-label="Previous month" onClick={() => turn(-1)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4l-6 6 6 6" /></svg></button>
          <h2 aria-live="polite">{say(day, { month: "long", year: "numeric" })}</h2>
          <button type="button" className="round" aria-label="Next month" onClick={() => turn(1)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 4l6 6-6 6" /></svg></button>
          <button type="button" className="round" aria-label="Close calendar" onClick={close}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 4.5l11 11M15.5 4.5l-11 11" /></svg></button>
        </header>
        <ol ref={grid} onKeyDown={keys}>
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <li key={d} aria-hidden="true">{d}</li>)}
          {Array.from({ length: days }, (_, i) => {
            const iso = add(first, i), here = on(iso), feast = holiday(iso);
            return (
              <li key={iso} style={i ? undefined : { gridColumnStart: new Date(`${first}T00:00:00Z`).getUTCDay() + 1 }}>
                <button type="button" tabIndex={iso === day ? 0 : -1} aria-pressed={iso === day} aria-current={iso === now ? "date" : undefined} className={here.length ? "event" : feast ? "feast" : undefined}
                  aria-label={[say(iso, { weekday: "long", day: "numeric", month: "long" }), feast, here.length && `${here.length} ${here.length === 1 ? "event" : "events"}`].filter(Boolean).join(", ")} onClick={() => setDay(iso)}>{i + 1}</button>
              </li>
            );
          })}
        </ol>
        <section aria-live="polite">
          <h3>{say(day, { weekday: "long", day: "numeric", month: "long" })}</h3>
          {holiday(day) && <p className="feast">{holiday(day)}</p>}
          {shown.map((e) => <article key={e.id}><h4>{e.title}</h4><p>{e.body}</p></article>)}
          {!shown.length && !holiday(day) && <p>{failed ? "Events could not load. Check your connection." : events ? "Nothing on this day." : "Loading events…"}</p>}
          {next && next.date !== day && <button type="button" className="next" onClick={() => setDay(next.date)}>Next: {next.title}, {say(next.date, { day: "numeric", month: "short" })}</button>}
        </section>
      </div>
    </dialog>
  );
}
