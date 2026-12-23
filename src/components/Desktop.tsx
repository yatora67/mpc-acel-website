import { useRef, useState } from "react";
import { clockText, dayText, weatherText, type Sky } from "../lib/sky";
import { about, type Announcement } from "../lib/content";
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

/** This month in Marikina. Pressing a day opens the calendar itself (Calendar.tsx) at that day. */
function Month({ events, open }: { events: Announcement[] | null; open: (day: string) => void }) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date()), [year, month, day] = today.split("-").map(Number);
  const first = new Date(Date.UTC(year, month - 1, 1)), days = new Date(Date.UTC(year, month, 0)).getUTCDate(), iso = (d: number) => `${today.slice(0, 8)}${String(d).padStart(2, "0")}`;
  const rows = Math.ceil((first.getUTCDay() + days) / 7) + 1; // the days fill the window, whether the month has four, five or six weeks
  const event = (d: number) => events?.find((e) => e.date === iso(d))?.title;
  const next = Array.from({ length: days - day + 1 }, (_, i) => day + i).find((d) => event(d) || dayName(month, d)); // what comes next this month
  return (
    <>
      <h3>{first.toLocaleDateString("en", { timeZone: "UTC", month: "long", year: "numeric" })}{next && <button type="button" onClick={() => open(iso(next))}>{event(next) ?? dayName(month, next)}{next === day ? "" : `, ${next}`}</button>}</h3>
      <ol style={{ "--row": `${(30.6 / rows).toFixed(2)}cqw` } as React.CSSProperties}>
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <li key={`d${i}`} aria-hidden="true">{d}</li>)}
        {Array.from({ length: days }, (_, i) => {
          const d = i + 1, on = event(d), feast = dayName(month, d);
          return <li key={d} style={i ? undefined : { gridColumnStart: first.getUTCDay() + 1 }}><button type="button" aria-current={d === day ? "date" : undefined} className={[on && "event", feast && "feast"].filter(Boolean).join(" ") || undefined} title={on ?? feast} aria-label={[d, on, feast].filter(Boolean).join(", ")} onClick={() => open(iso(d))}>{d}</button></li>;
        })}
      </ol>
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

type Props = { sky: Sky; events: Announcement[] | null; openMenu: () => void; turnOff: () => void; openAbout: () => void; openCalendar: (day?: string) => void };

/**
 * What the monitor shows once it has started: a small desktop whose windows can be moved, closed and opened again.
 * One design for every screen, scaled with the monitor. `paintDesktop` in src/lib/machine.ts draws a copy of it.
 */
export default function Desktop({ sky, events, openMenu, turnOff, openAbout, openCalendar }: Props) {
  const [order, setOrder] = useState<Id[]>(["calendar", "logic", "info"]); // last is in front
  const [closed, setClosed] = useState<Id[]>(() => (small().matches ? ["logic"] : [])); // a phone starts with one window less, so the programs are large enough to press
  const [moved, setMoved] = useState<Partial<Record<Id, [number, number]>>>({});
  const drag = useRef<{ id: Id; x: number; y: number; from: [number, number] }>(null);
  const front = (id: Id) => setOrder((o) => [...o.filter((k) => k !== id), id]);
  const toggle = (id: Id) => {
    const shown = !closed.includes(id), top = order.filter((k) => !closed.includes(k)).at(-1) === id;
    if (shown && top) return setClosed((c) => [...c, id]);
    setClosed((c) => c.filter((k) => k !== id)); front(id);
  };
  const frame = (id: Id, body: React.ReactNode) => closed.includes(id) ? null : (
    <section key={id} className={`window ${id}`} aria-label={titles[id]} style={{ zIndex: order.indexOf(id) + 1, translate: moved[id]?.map((v) => `${v}cqw`).join(" ") }}
      onPointerDown={(e) => {
        front(id);
        // The whole window can be grabbed. With a finger only the title bar, so swiping over the text still travels.
        const on = e.target as HTMLElement;
        if (e.button || on.closest("button") || (e.pointerType === "touch" && !on.closest("header")) || small().matches) return;
        getSelection()?.removeAllRanges();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { id, x: e.clientX, y: e.clientY, from: moved[id] ?? [0, 0] };
      }}
      onPointerMove={(e) => {
        const d = drag.current, el = e.currentTarget, room = el.offsetParent as HTMLElement;
        if (!d || d.id !== id) return;
        const unit = room.clientWidth / 100, keep = (v: number, start: number, size: number, all: number) => Math.min((all - size - start) / unit, Math.max(-start / unit, v));
        setMoved((m) => ({ ...m, [id]: [
          keep(d.from[0] + (e.clientX - d.x) / unit, el.offsetLeft, el.offsetWidth, room.clientWidth),
          keep(d.from[1] + (e.clientY - d.y) / unit, el.offsetTop, el.offsetHeight, room.clientHeight * 0.889),
        ] }));
      }}
      onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
    >
      <header>
        <Icon d={icons[id]} /><span>{titles[id]}</span>
        <button type="button" aria-label={`Close ${titles[id]}`} onClick={() => { setClosed((c) => [...c, id]); document.querySelector<HTMLElement>(`[data-task="${id}"]`)?.focus({ preventScroll: true }); }}><Icon d="M5 5l10 10M15 5L5 15" /></button>
      </header>
      <div>{body}</div>
    </section>
  );

  return (
    <div className="desktop" onDragStart={(e) => e.preventDefault()}>
      <nav className={closed.includes("logic") ? "apps wide" : "apps"} aria-label="Open">
        {apps.map(({ id, name, icon }) => <a key={id} href={`#${id}`} draggable={false}><Icon d={icon} />{name}</a>)}
      </nav>
      {frame("info", <><h2>{about}</h2> <button type="button" className="to-more" aria-label="More about ACEL" onClick={openAbout}>More</button></>)}
      {frame("calendar", <Month events={events} open={openCalendar} />)}
      {frame("logic", <Logic />)}
      <div className="taskbar">
        <button type="button" className="off" aria-label="Turn off" title="Turn off" onClick={turnOff}><Icon d="M10 2.5v7M6 5.2a6.2 6.2 0 1 0 8 0" /></button>
        <div>
          <button type="button" className="start-key" aria-label="Open the menu" title="Menu" onClick={openMenu}><img src="/logo-small.webp" alt="" /></button>
          {(Object.keys(titles) as Id[]).map((id) => <button key={id} type="button" className="task" data-task={id} aria-pressed={!closed.includes(id)} aria-label={titles[id]} title={titles[id]} onClick={() => toggle(id)}><Icon d={icons[id]} /></button>)}
        </div>
        <button type="button" className="now" aria-label="Open the calendar" title="Calendar" onClick={() => openCalendar()}>{sky.known && <span>{weatherText(sky)}</span>}<span>{dayText()}</span><time>{clockText(sky)}</time></button>
      </div>
    </div>
  );
}
