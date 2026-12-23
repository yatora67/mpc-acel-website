import { clockText, dayText, weatherText, type Sky } from "../lib/sky";
import { about } from "../lib/content";
import { sections } from "../lib/sections";

/** The programs on the desktop. Opening one travels to the part that runs it. */
const apps = sections.filter((s) => "icon" in s);

/**
 * What the monitor shows once it has started. One design for every screen, scaled with the monitor, so it holds
 * only what a phone can show readably. `paintDesktop` in src/lib/machine.ts draws the same picture.
 */
export default function Desktop({ sky, openMenu, turnOff, openAbout, openCalendar }: { sky: Sky; openMenu: () => void; turnOff: () => void; openAbout: () => void; /** With it, the date and time can be pressed. */ openCalendar?: () => void }) {
  const now = <>{sky.known && <span>{weatherText(sky)}</span>}<span>{dayText()}</span><time>{clockText(sky)}</time></>;
  return (
    <div className="desktop" onDragStart={(e) => e.preventDefault()}>
      <section className="window" aria-label="About ACEL">
        <p className="title"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3a7 7 0 1 0 0 14a7 7 0 0 0 0-14M10 9v4.500M10 6.400v.2" /></svg>About ACEL<button type="button" className="to-more" aria-label="More about ACEL" onClick={openAbout}>More</button></p>
        <h2>{about}</h2>
      </section>
      <nav className="apps" aria-label="Open">
        {apps.map(({ id, name, icon }) => <a key={id} href={`#${id}`} draggable={false}><svg viewBox="0 0 20 20" aria-hidden="true"><path d={icon} /></svg>{name}</a>)}
      </nav>
      <div className="taskbar">
        <button type="button" className="off" aria-label="Turn off" title="Turn off" onClick={turnOff}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.500v7M6 5.200a6.200 6.200 0 1 0 8 0" /></svg></button>
        <button type="button" className="start-key" aria-label="Open the menu" title="Menu" onClick={openMenu}><img src="/logo-small.webp" alt="" /></button>
        {openCalendar ? <button type="button" className="now" aria-label="Open the calendar" title="Calendar" onClick={openCalendar}>{now}</button> : <p className="now">{now}</p>}
      </div>
    </div>
  );
}
