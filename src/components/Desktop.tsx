import { useRef, useState } from "react";
import type { Sky } from "../lib/sky";
import { about } from "../lib/content";

/** The programs on the desktop. Opening one travels to the part that runs it. */
const apps = [
  ["officers", "Officers", "M7.500 9.500a3 3 0 1 0 0-6a3 3 0 0 0 0 6M2 16.500c0-3 2.500-4.500 5.500-4.500s5.500 1.500 5.500 4.500M13 3.800a3 3 0 0 1 0 5.400M15 12.400c2 .5 3 2 3 4.100"],
  ["work", "What we do", "M3 6h14v9.500H3zM7.500 6V3.500h5V6M3 10.500h14"],
  ["announcements", "News", "M3 8v4h3l7 4V4L6 8zM15.500 7.500a4 4 0 0 1 0 5"],
  ["connect", "Connect", "M2.500 8a11 11 0 0 1 15 0M5 11a7.300 7.300 0 0 1 10 0M7.600 13.800a3.600 3.600 0 0 1 4.800 0M10 16.600v.1"],
  ["shop", "Shop", "M4 7h12l1 10H3zM7 9V6a3 3 0 0 1 6 0v3"],
  ["files", "Files", "M2.500 5h5l1.800 2h8.200v9h-15z"],
];

type Id = "info" | "calendar" | "logic";
const titles: Record<Id, string> = { info: "About ACEL", calendar: "Calendar", logic: "Logic gate" };
const icons: Record<Id | "power", string> = {
  power: "M10 2.500v7M6 5.200a6.200 6.200 0 1 0 8 0",
  info: "M10 3a7 7 0 1 0 0 14a7 7 0 0 0 0-14M10 9v4.500M10 6.400v.2",
  calendar: "M3.500 5h13v11.500h-13zM3.500 8.500h13M7 3v3M13 3v3",
  logic: "M6 4.500h4a5.500 5.500 0 0 1 0 11H6zM2.500 7.500H6M2.500 12.500H6M15.500 10h2.500",
};
const Icon = ({ name }: { name: keyof typeof icons }) => <svg viewBox="0 0 20 20" aria-hidden="true"><path d={icons[name]} /></svg>;

const time = (minute: number) => `${Math.floor(minute / 60) % 12 || 12}:${String(minute % 60).padStart(2, "0")} ${minute < 720 ? "AM" : "PM"}`;
const weather = (s: Sky) => s.storm ? "Thunderstorm" : s.rain > 0.5 ? "Rain" : s.rain ? "Light rain" : s.cloud > 0.6 ? "Cloudy" : s.night > 0.5 ? "Clear night" : "Sunny";

/** This month in Marikina, with today marked. */
function Calendar() {
  const [year, month, day] = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date()).split("-").map(Number);
  const first = new Date(Date.UTC(year, month - 1, 1)), days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return (
    <>
      <h3>{first.toLocaleDateString("en", { timeZone: "UTC", month: "long", year: "numeric" })}</h3>
      <ol>
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <li key={`d${i}`} className="name" aria-hidden="true">{d}</li>)}
        {Array.from({ length: days }, (_, i) => (
          <li key={i} style={i ? undefined : { gridColumnStart: first.getUTCDay() + 1 }} aria-current={i + 1 === day ? "date" : undefined}>{i + 1}</li>
        ))}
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
  NAND: ["M42 4h9a26 26 0 0 1 0 52H42zM77 30a3.500 3.500 0 1 0 7 0a3.500 3.500 0 1 0-7 0", "", 42],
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

/** What the monitor shows once it has started: a small desktop whose windows can be moved, closed and opened again. */
export default function Desktop({ sky, openMenu, turnOff }: { sky: Sky; openMenu: () => void; turnOff: () => void }) {
  const [order, setOrder] = useState<Id[]>(["calendar", "logic", "info"]); // last is in front
  const [closed, setClosed] = useState<Id[]>([]);
  const [moved, setMoved] = useState<Partial<Record<Id, [number, number]>>>({});
  const drag = useRef<{ id: Id; x: number; y: number; from: [number, number] }>(null);
  const front = (id: Id) => setOrder((o) => [...o.filter((k) => k !== id), id]);
  const toggle = (id: Id) => {
    const shown = !closed.includes(id), top = order.filter((k) => !closed.includes(k)).at(-1) === id;
    if (shown && top) return setClosed((c) => [...c, id]);
    setClosed((c) => c.filter((k) => k !== id)); front(id);
  };
  const today = new Date().toLocaleDateString("en", { timeZone: "Asia/Manila", weekday: "short", day: "numeric", month: "short" });

  const frame = (id: Id, body: React.ReactNode) => closed.includes(id) ? null : (
    <section key={id} className={`window ${id}`} aria-label={titles[id]} style={{ zIndex: order.indexOf(id) + 1, translate: moved[id]?.map((v) => `${v}cqw`).join(" ") }}
      onPointerDown={(e) => {
        front(id);
        // The whole window can be grabbed. With a finger only the title bar, so swiping over the text still travels.
        const on = e.target as HTMLElement;
        if (e.button || on.closest("button") || (e.pointerType === "touch" && !on.closest("header")) || matchMedia("(orientation: portrait), (max-height: 559.98px)").matches) return;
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
          keep(d.from[1] + (e.clientY - d.y) / unit, el.offsetTop, el.offsetHeight, room.clientHeight * 0.91),
        ] }));
      }}
      onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
    >
      <header>
        <Icon name={id} /><span>{titles[id]}</span>
        <button type="button" aria-label={`Close ${titles[id]}`} onClick={() => { setClosed((c) => [...c, id]); document.querySelector<HTMLElement>(`[data-task="${id}"]`)?.focus({ preventScroll: true }); }}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" /></svg></button>
      </header>
      <div>{body}</div>
    </section>
  );

  return (
    <div className="desktop" onDragStart={(e) => e.preventDefault()}>
      {frame("info", <h2>{about}</h2>)}
      {frame("calendar", <Calendar />)}
      {frame("logic", <Logic />)}
      <nav className="apps" aria-label="Open">
        {apps.map(([id, name, icon]) => <a key={id} href={`#${id}`} draggable={false}><svg viewBox="0 0 20 20" aria-hidden="true"><path d={icon} /></svg>{name}</a>)}
      </nav>
      <div className="taskbar">
        <button type="button" className="off" aria-label="Turn off" title="Turn off" onClick={turnOff}><Icon name="power" /></button>
        <button type="button" className="start-key" aria-label="Open the menu" onClick={openMenu}><img src="/logo-small.webp" alt="" /></button>
        {(Object.keys(titles) as Id[]).map((id) => (
          <button key={id} type="button" className="task" data-task={id} aria-pressed={!closed.includes(id)} aria-label={titles[id]} title={titles[id]} onClick={() => toggle(id)}><Icon name={id} /></button>
        ))}
        <p>{sky.known && <span className="now">{weather(sky)}</span>}<span className="day">{today}</span><time>{time(sky.minute)}</time></p>
      </div>
    </div>
  );
}
