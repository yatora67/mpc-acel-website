import { useState } from "react";
import { clockText, dayText, weatherText, type Sky } from "../lib/sky";
import { about } from "../lib/content";
import { sections } from "../lib/sections";

/** The programs on the desktop. Opening one travels to the part that runs it. */
const apps = sections.filter((s) => "icon" in s);
const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 20 20" aria-hidden="true"><path d={d} /></svg>;
const INFO = "M10 3a7 7 0 1 0 0 14a7 7 0 0 0 0-14M10 9v4.5M10 6.4v.2";

type Props = { sky: Sky; openMenu: () => void; turnOff: () => void; openAbout: () => void; openCalendar: () => void };

/**
 * What the monitor shows once it has started: programs at the left, a window, and a taskbar with its keys in the middle.
 * One design for every screen, scaled with the monitor, so it holds only what a phone can show readably.
 * `paintDesktop` in src/lib/machine.ts draws the same picture.
 */
export default function Desktop({ sky, openMenu, turnOff, openAbout, openCalendar }: Props) {
  const [open, setOpen] = useState(true); // the window. Put away, it waits in the taskbar
  return (
    <div className="desktop" onDragStart={(e) => e.preventDefault()}>
      <nav className="apps" aria-label="Open">
        {apps.map(({ id, name, icon }) => <a key={id} href={`#${id}`} draggable={false}><Icon d={icon} />{name}</a>)}
      </nav>
      {open && <section className="window" aria-label="About ACEL">
        <header>
          <p><Icon d={INFO} />About ACEL</p>
          <button type="button" aria-label="Minimize" onClick={() => setOpen(false)}><Icon d="M5.5 10h9" /></button>
          <button type="button" aria-label="Maximize: more about ACEL" onClick={openAbout}><Icon d="M6 6h8v8H6z" /></button>
          <button type="button" aria-label="Close" onClick={() => setOpen(false)}><Icon d="M6 6l8 8M14 6l-8 8" /></button>
        </header>
        <div><h2>{about}</h2> <button type="button" className="to-more" aria-label="More about ACEL" onClick={openAbout}>More</button></div>
      </section>}
      <div className="taskbar">
        <p className="weather">{sky.known && weatherText(sky)}</p>
        <div>
          <button type="button" className="start-key" aria-label="Open the menu" title="Menu" onClick={openMenu}><img src="/logo-small.webp" alt="" /></button>
          <button type="button" className="task" aria-label="About ACEL" title="About ACEL" aria-pressed={open} onClick={() => setOpen(!open)}><Icon d={INFO} /></button>
          <button type="button" className="off" aria-label="Turn off" title="Turn off" onClick={turnOff}><Icon d="M10 2.5v7M6 5.2a6.2 6.2 0 1 0 8 0" /></button>
        </div>
        <button type="button" className="now" aria-label="Open the calendar" title="Calendar" onClick={openCalendar}><time>{clockText(sky)}</time><span>{dayText()}</span></button>
      </div>
    </div>
  );
}
