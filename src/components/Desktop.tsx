import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { clockText, dayText, weatherText, type Sky } from "../lib/sky";
import { about, work, type Announcement } from "../lib/content";
import { dayName } from "../lib/holidays";
import { sections } from "../lib/sections";

type Id = "info" | "calendar" | "logic";
const titles: Record<Id, string> = { info: "About ACEL", calendar: "Calendar", logic: "Logic gate" };
const icons: Record<Id, string> = {
  info: "M10 3a7 7 0 1 0 0 14a7 7 0 0 0 0-14M10 9v4.5M10 6.4v.2",
  calendar: "M3.5 5h13v11.5h-13zM3.5 8.5h13M7 3v3M13 3v3",
  logic: "M1 7.5h5M1 12.5h5M6 4.5h3.5a5.5 5.5 0 0 1 0 11H6zM15 10h4",
};
/** The programs on the desktop. Opening one travels to the part that runs it. */
const apps = sections.filter((s) => "icon" in s);
const small = () => matchMedia("(orientation: portrait), (max-height: 559.98px)");
const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 20 20" aria-hidden="true"><path d={d} /></svg>;

const now = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date());
const say = (iso: string, how: Intl.DateTimeFormatOptions) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en", { timeZone: "UTC", ...how });
const holiday = (iso: string) => dayName(+iso.slice(5, 7), +iso.slice(8));
const add = (iso: string, days: number) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); };

type MonthProps = { events: Announcement[] | null; failed: boolean; day: string; /** Pressing a day fills the monitor with the window. */ pick: (day: string) => void; turn: (day: string) => void; full: boolean };
/** A month in Marikina. A post of News belongs to its date: its day is marked, and pressing the day shows it beside the month. */
function Month({ events, failed, day, pick, turn, full }: MonthProps) {
  const today = now(), first = `${day.slice(0, 8)}01`, lead = new Date(`${first}T00:00:00Z`).getUTCDay(), days = new Date(Date.UTC(+day.slice(0, 4), +day.slice(5, 7), 0)).getUTCDate();
  const rows = Math.ceil((lead + days) / 7) + 1; // the days fill the window, whether the month has four, five or six weeks
  const on = (iso: string) => events?.filter((e) => e.date === iso) ?? [], shown = on(day);
  const list = Array.from({ length: days }, (_, i) => add(first, i)), next = list.find((d) => d >= today && (on(d).length || holiday(d))); // what comes next this month
  const later = events?.filter((e) => e.date > today).sort((a, b) => a.date.localeCompare(b.date))[0];
  const month = (by: number) => { const to = new Date(Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1 + by, 1)).toISOString().slice(0, 10); turn(to.slice(0, 7) === today.slice(0, 7) ? today : to); };
  const keys = (e: React.KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], from = (e.target as HTMLElement).dataset.day;
    if (!by || !from) return;
    const to = add(from, by); e.preventDefault(); e.stopPropagation(); if (to.slice(0, 7) !== day.slice(0, 7)) turn(to);
    const grid = e.currentTarget; requestAnimationFrame(() => grid.querySelector<HTMLElement>(`[data-day="${to}"]`)?.focus({ preventScroll: true }));
  };
  return (
    <>
      <div>
        <h3>
          <button type="button" aria-label="Previous month" onClick={() => month(-1)}><Icon d="M12 5l-5 5 5 5" /></button>
          <span data-month aria-live="polite">{say(day, { month: "long", year: "numeric" })}</span>
          <button type="button" aria-label="Next month" onClick={() => month(1)}><Icon d="M8 5l5 5-5 5" /></button>
          {!full && next && <button type="button" className="coming" onClick={() => pick(next)}>{on(next)[0]?.title ?? holiday(next)}{next === today ? "" : `, ${+next.slice(8)}`}</button>}
        </h3>
        <ol style={{ "--row": `${(30.6 / rows).toFixed(2)}cqw` } as React.CSSProperties} onKeyDown={keys}>
          {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <li key={`d${i}`} aria-hidden="true">{d}</li>)}
          {list.map((iso, i) => {
            const here = on(iso), feast = holiday(iso);
            return <li key={iso} style={i ? undefined : { gridColumnStart: lead + 1 }}><button type="button" data-day={iso} tabIndex={iso === day ? 0 : -1} aria-current={iso === today ? "date" : undefined} aria-pressed={full && iso === day} className={[here.length && "event", feast && "feast"].filter(Boolean).join(" ") || undefined}
              title={here[0]?.title ?? feast} aria-label={[say(iso, { weekday: "long", day: "numeric", month: "long" }), feast, here.length && `${here.length} ${here.length === 1 ? "event" : "events"}`].filter(Boolean).join(", ")} onClick={() => pick(iso)}>{i + 1}</button></li>;
          })}
        </ol>
      </div>
      {full && <section className="scroll" aria-live="polite" tabIndex={0} aria-label="Events">
        <h4>{say(day, { weekday: "long", day: "numeric", month: "long" })}</h4>
        {holiday(day) && <p className="feast">{holiday(day)}</p>}
        {shown.map((e) => <article key={e.id}><h5>{e.title}</h5><p>{e.body}</p></article>)}
        {!shown.length && !holiday(day) && <p>{failed ? "Events could not load." : events ? "Nothing on this day." : "Loading events…"}</p>}
        {later && later.date !== day && <button type="button" onClick={() => pick(later.date)}>Next: {later.title}, {say(later.date, { day: "numeric", month: "short" })}</button>}
      </section>}
    </>
  );
}

const gates = { AND: (a: boolean, b: boolean) => a && b, OR: (a: boolean, b: boolean) => a || b, XOR: (a: boolean, b: boolean) => a !== b, NAND: (a: boolean, b: boolean) => !(a && b) };
type Gate = keyof typeof gates;
/** The symbol of each gate, and where its inputs end. */
const shapes: Record<Gate, [body: string, back: string, input: number]> = {
  AND: ["M42 4h16a26 26 0 0 1 0 52H42z", "", 42],
  OR: ["M40 4h10q23 2 34 26q-11 24-34 26H40q10-26 0-52z", "", 43],
  XOR: ["M47 4h6q21 2 31 26q-10 24-31 26h-6q10-26 0-52z", "M39 4q10 26 0 52", 42],
  NAND: ["M42 4h9a26 26 0 0 1 0 52H42zM77 30a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0", "", 42],
};
/** Two switches, one gate and a light. */
function Logic() {
  const [gate, setGate] = useState<Gate>("AND");
  const [a, setA] = useState(true), [b, setB] = useState(false);
  const out = gates[gate](a, b), [body, back, input] = shapes[gate];
  return (
    <>
      <div className="gates" role="group" aria-label="Gate">
        {(Object.keys(gates) as Gate[]).map((g) => <button key={g} type="button" aria-pressed={g === gate} onClick={() => setGate(g)}>{g}</button>)}
      </div>
      <div className="circuit">
        <button type="button" aria-pressed={a} aria-label={`Input A is ${+a}`} onClick={() => setA(!a)}>A <b>{+a}</b></button>
        <button type="button" aria-pressed={b} aria-label={`Input B is ${+b}`} onClick={() => setB(!b)}>B <b>{+b}</b></button>
        <svg viewBox="0 0 120 60" aria-hidden="true">
          <path className={a ? "hot" : ""} d={`M0 14H${input}`} /><path className={b ? "hot" : ""} d={`M0 46H${input}`} /><path className={out ? "hot" : ""} d="M84 30H120" />
          <path className="body" d={body} />{back && <path className="body arc" d={back} />}
        </svg>
        <output className={out ? "hot" : ""} aria-label={`Output is ${+out}`}>{+out}</output>
      </div>
    </>
  );
}

type Props = { sky: Sky; events: Announcement[] | null; failed: boolean; /** The part the visitor is at. */ here: string; /** Counts how often another part asked for the calendar. */ asked: number; openMenu: () => void; turnOff: () => void };

/**
 * What the monitor shows once it has started: a small desktop whose windows can be moved, closed and opened again.
 * One design for every screen, scaled with the monitor. `paintDesktop` in src/lib/machine.ts draws a copy of it.
 */
export default function Desktop({ sky, events, failed, here, asked, openMenu, turnOff }: Props) {
  const [order, setOrder] = useState<Id[]>(["calendar", "logic", "info"]); // last is in front
  const [closed, setClosed] = useState<Id[]>(() => (small().matches ? ["logic"] : [])); // a phone starts with one window less, so the programs are large enough to press
  const [moved, setMoved] = useState<Partial<Record<Id, [number, number]>>>({});
  // One window can fill the monitor: the calendar with a day, or About with everything there is to say. Nothing here opens over the page.
  const [full, setFull] = useState<Id>(), [day, setDay] = useState(now);
  const show = (id: Id) => { setClosed((c) => c.filter((k) => k !== id)); front(id); setFull(id); };
  const pick = (to: string) => { setDay(to); show("calendar"); };
  useEffect(() => { if (asked) pick(now()); }, [asked]);
  useEffect(() => { if (here !== "about") { setFull(undefined); setDay(now()); } }, [here]); // the copy of the desktop on the monitor shows it as it began
  useEffect(() => {
    if (!full) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("dialog[open]")) setFull(undefined); };
    addEventListener("keydown", key); return () => removeEventListener("keydown", key);
  }, [full]);
  // Only a text longer than its window scrolls: phones draw what can scroll less sharply.
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { const text = box.current!.querySelector<HTMLElement>(".scroll"); if (!text) return; text.style.overflowY = "hidden"; if (text.scrollHeight > text.clientHeight + 1) text.style.overflowY = "auto"; });
  const drag = useRef<{ id: Id; x: number; y: number; from: [number, number]; to?: [number, number] }>(null);
  /** Ends a drag. Until then only the window itself was moved, so nothing else on the screen was drawn again. */
  const drop = (el: HTMLElement) => { const d = drag.current; drag.current = null; el.classList.remove("held"); document.documentElement.classList.remove("dragging"); if (d?.to) setMoved((m) => ({ ...m, [d.id]: d.to })); };
  const front = (id: Id) => setOrder((o) => [...o.filter((k) => k !== id), id]);
  const toggle = (id: Id) => {
    if (full && full !== id) setFull(undefined);
    const shown = !closed.includes(id), top = order.filter((k) => !closed.includes(k)).at(-1) === id;
    if (shown && top) return setClosed((c) => [...c, id]);
    setClosed((c) => c.filter((k) => k !== id)); front(id);
  };
  const frame = (id: Id, body: React.ReactNode) => closed.includes(id) ? null : (
    <section key={id} className={`window ${id}${full === id ? " full" : ""}`} aria-label={titles[id]} style={{ zIndex: order.indexOf(id) + 1, translate: full === id ? undefined : moved[id]?.map((v) => `${v}cqw`).join(" ") }}
      onPointerDown={(e) => {
        front(id);
        // The whole window can be grabbed. With a finger only the title bar, so swiping over the text still travels.
        const on = e.target as HTMLElement;
        if (e.button || full === id || on.closest("button, a, .scroll") || (e.pointerType === "touch" && !on.closest("header")) || small().matches) return;
        getSelection()?.removeAllRanges();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { id, x: e.clientX, y: e.clientY, from: moved[id] ?? [0, 0] };
      }}
      onPointerMove={(e) => {
        const d = drag.current, el = e.currentTarget, room = el.offsetParent as HTMLElement;
        if (!d || d.id !== id) return;
        const unit = room.clientWidth / 100, keep = (v: number, start: number, size: number, all: number) => Math.min((all - size - start) / unit, Math.max(-start / unit, v));
        if (!d.to) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4) return; el.classList.add("held"); document.documentElement.classList.add("dragging"); } // the camera holds still meanwhile (src/lib/machine.ts)
        d.to = [
          keep(d.from[0] + (e.clientX - d.x) / unit, el.offsetLeft, el.offsetWidth, room.clientWidth),
          keep(d.from[1] + (e.clientY - d.y) / unit, el.offsetTop, el.offsetHeight, room.clientHeight * 0.889),
        ];
        el.style.translate = d.to.map((v) => `${v}cqw`).join(" ");
      }}
      onPointerUp={(e) => drop(e.currentTarget)} onPointerCancel={(e) => drop(e.currentTarget)}
    >
      <header>
        <Icon d={icons[id]} /><span>{titles[id]}</span>
        {id !== "logic" && <button type="button" aria-label={full === id ? `Make ${titles[id]} smaller` : `Fill the monitor with ${titles[id]}`} onClick={() => (full === id ? setFull(undefined) : show(id))}><Icon d={full === id ? "M7.5 7.5V4.5h8v8h-3M4.5 7.5h8v8h-8z" : "M5 5h10v10H5z"} /></button>}
        <button type="button" aria-label={`Close ${titles[id]}`} onClick={() => { if (full === id) setFull(undefined); setClosed((c) => [...c, id]); document.querySelector<HTMLElement>(`[data-task="${id}"]`)?.focus({ preventScroll: true }); }}><Icon d="M5 5l10 10M15 5L5 15" /></button>
      </header>
      <div>{body}</div>
    </section>
  );

  return (
    <div ref={box} className="desktop" onDragStart={(e) => e.preventDefault()}>
      <nav className={closed.includes("logic") ? "apps wide" : "apps"} aria-label="Open">
        {apps.map(({ id, name, icon }) => <a key={id} href={`#${id}`} draggable={false}><Icon d={icon} />{name}</a>)}
      </nav>
      {frame("info", full === "info" ? <div className="scroll" tabIndex={0} role="region" aria-label="More about ACEL">
        <h2>Alliance of Computer Engineering Leaders</h2>
        <p>{about}</p>
        <ul>{work.map((w) => <li key={w.title}><h3>{w.title}</h3><p>{w.body}</p></li>)}</ul>
      </div> : <><h2>{about}</h2> <button type="button" className="to-more" aria-label="More about ACEL" onClick={() => show("info")}>More</button></>)}
      {frame("calendar", <Month events={events} failed={failed} day={day} pick={pick} turn={setDay} full={full === "calendar"} />)}
      {frame("logic", <Logic />)}
      <div className="taskbar">
        <button type="button" className="off" aria-label="Turn off" title="Turn off" onClick={turnOff}><Icon d="M10 2.5v7M6 5.2a6.2 6.2 0 1 0 8 0" /></button>
        <div>
          <button type="button" className="start-key" aria-label="Open the menu" title="Menu" onClick={openMenu}><img src="/logo-small.webp" alt="" /></button>
          {(Object.keys(titles) as Id[]).map((id) => <button key={id} type="button" className="task" data-task={id} aria-pressed={!closed.includes(id)} aria-label={titles[id]} title={titles[id]} onClick={() => toggle(id)}><Icon d={icons[id]} /></button>)}
        </div>
        <button type="button" className="now" aria-label="Open the calendar" title="Calendar" onClick={() => (full === "calendar" ? setFull(undefined) : pick(now()))}>{sky.known && <span>{weatherText(sky)}</span>}<span>{dayText()}</span><time>{clockText(sky)}</time></button>
      </div>
    </div>
  );
}
