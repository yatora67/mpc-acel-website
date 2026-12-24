import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { fetchPictures } from "./components/AboutPage";
import Machine, { type Mounted } from "./components/Machine";
import PartsMenu, { type Spots } from "./components/PartsMenu";
import Connect from "./components/Connect";
import Cue from "./components/Cue";
import Desktop from "./components/Desktop";
import Guide from "./components/Guide";
import Officers from "./components/Officers";
import Shop from "./components/Shop";
import Trace from "./components/Trace";
import { useSky } from "./lib/sky";
import type { Within } from "./lib/machine";
import { useMenu } from "./lib/menu";
import { navigate } from "./lib/navigate";
import { left, usePlain } from "./lib/plain";
import { onTurned, turned } from "./lib/upright";
import { loadAnnouncements, loadFiles, loadOfficers, seats, work, type Announcement, type SharedFile } from "./lib/content";

gsap.registerPlugin(ScrollTrigger);

const showDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric" });

/** Stays in place while it tries again, so keyboard focus is kept. */
function Failed({ what, busy, retry }: { what: string; busy: boolean; retry: () => void }) {
  return <>{busy ? `Loading ${what.toLowerCase()}. ` : `${what} could not load. `}<button type="button" aria-disabled={busy} onClick={(e) => { e.currentTarget.closest("section")?.setAttribute("data-retried", ""); if (!busy) retry(); }}>Try again</button></>;
}

type Props = { /** Another page is open: the tour waits where it is. */ away: boolean; within: Within; portal: (m: Mounted | null) => void; enterShop: () => void; enterAbout: () => void };

export default function App({ away, within, portal, enterShop, enterAbout }: Props) {
  const [officers, setOfficers] = useState(seats);
  const [announcements, setAnnouncements] = useState<Announcement[] | null>(null);
  const [files, setFiles] = useState<SharedFile[] | null>(null);
  // What the network card's lights show: asking the database, answered, or no connection.
  const [net, setNet] = useState<"ask" | "ok" | "fail">("ask");
  const asked = useRef(0);
  const askNews = () => {
    asked.current = Date.now(); setNet("ask");
    loadAnnouncements().then((list) => { setAnnouncements((old) => (JSON.stringify(old) === JSON.stringify(list) ? old : list)); setNet("ok"); }).catch(() => { setNet("fail"); setFailed((f) => ({ ...f, news: true })); });
  };
  const [failed, setFailed] = useState({ news: false, files: false });
  const [filesBusy, setFilesBusy] = useState(true);
  const askFiles = () => {
    setFilesBusy(true);
    loadFiles().then(setFiles).catch(() => setFailed((f) => ({ ...f, files: true }))).finally(() => setFilesBusy(false));
  };
  const [here, setHere] = useState("top");
  const { open: menuOpen, solid, setOpen: setMenuOpen, leave: leaveMenu, choose, settled } = useMenu();
  // The calendar lives on the monitor, so whoever asks for it elsewhere is taken there.
  const [wantDates, setWantDates] = useState(0), openDates = () => { setWantDates((n) => n + 1); document.querySelector<HTMLElement>('[data-part-link="about"]')?.click(); };
  const place = useRef<((spots: Spots) => void) | null>(null);
  // The monitor says goodbye first. Without 3D or motion it goes straight back to the start.
  const shutDown = useRef<((done: () => void) => boolean) | null>(null);
  const turnOff = () => {
    leaveMenu(); setCue(false);
    const start = () => document.querySelector<HTMLElement>(".mark")!.click();
    if (!shutDown.current?.(start)) start();
  };
  // Power on switches the computer on where it stands.
  const power = useRef<(() => void) | null>(null);
  useEffect(() => {
    const press = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest(".on-button")) return; setCue(false); power.current?.(); };
    document.addEventListener("click", press); return () => document.removeEventListener("click", press);
  }, []);
  useEffect(() => { document.documentElement.dataset.here = here; if (here === "about") fetchPictures(); }, [here]);
  // A phone on its side: a flight on its way stops where it is and goes on later. Lists that came meanwhile are measured when it stands again.
  const late = useRef(false);
  useEffect(() => onTurned(() => { gsap.globalTimeline.paused(turned()); if (!turned() && late.current) { late.current = false; journey.current?.measure(); ScrollTrigger.refresh(); } }), []);
  // Another page is open: nothing here keeps ticking.
  useEffect(() => { if (!away) return; const t = setTimeout(() => gsap.ticker.sleep(), 1200); return () => { clearTimeout(t); gsap.ticker.wake(); }; }, [away]);
  // Arriving at the network card asks again.
  useEffect(() => { if (here === "announcements" && Date.now() - asked.current > 20000) askNews(); }, [here]);
  const [step, setStep] = useState(0);
  useEffect(() => {
    // If this fails the page keeps showing the seats without names.
    loadOfficers().then((list) => { if (list.length) setOfficers(list); }).catch(console.error);
    askNews();
    askFiles();
  }, []);

  const sky = useSky();
  const aim = useRef(location.hash.slice(1));
  const journey = useRef<ReturnType<typeof navigate>>(undefined);
  const plain = usePlain();
  const [cue, setCue] = useState(false);
  const moveTold = useRef(false); // the guide has said how to move
  const showCue = useCallback(() => { if (!moveTold.current) setCue(true); }, []), dropCue = useCallback(() => setCue(false), []);
  const toldMove = useCallback(() => { moveTold.current = true; setCue(false); }, []), closeMenu = useCallback(() => setMenuOpen(false), [setMenuOpen]);
  useEffect(() => { if (here !== "about" && here !== "top") setCue(false); }, [here]);
  useLayoutEffect(() => {
    if (!plain) journey.current = navigate((part, n) => { setHere(part); setStep(n); });
    // The page is an ordinary one, so only the menu needs to know where we are.
    let wide = innerWidth, spot: [HTMLElement, number] | undefined;
    const look = () => {
      if (innerWidth !== wide) return; // turned or resized: `turned` puts the visitor back first
      const line = document.documentElement.classList.contains("flat") ? Math.max(110, innerHeight * 0.2) : innerHeight * 0.5;
      const el = Array.from(document.querySelectorAll<HTMLElement>("[data-part]")).filter((e) => e.offsetHeight && e.getBoundingClientRect().top < line).at(-1);
      if (el) { const r = el.getBoundingClientRect(); spot = [el, -r.top / r.height]; }
      setHere(el?.dataset.part ?? "top");
    };
    const turned = () => { if (innerWidth === wide) return; wide = innerWidth; if (spot) { const r = spot[0].getBoundingClientRect(); scrollTo(0, scrollY + r.top + spot[1] * r.height); } look(); };
    let settled = 0;
    if (plain) { addEventListener("scroll", look, { passive: true }); addEventListener("resize", turned); settled = requestAnimationFrame(look); }
    // The layout changed under the visitor: go back to what they were looking at.
    if (left) { ScrollTrigger.refresh(); (left.offsetHeight ? left : document.getElementById("officers"))?.scrollIntoView({ block: left.matches(".officer") ? "center" : "start", behavior: "instant" }); if (plain) look(); }
    // Whoever pressed a button that is gone now continues from the part they were at.
    if (document.activeElement === document.body || document.activeElement?.closest("#startup")) { const part = left?.closest<HTMLElement>("[data-part]"); if (part) { part.tabIndex = -1; part.focus({ preventScroll: true }); } }
    return () => { journey.current?.end(); journey.current = undefined; cancelAnimationFrame(settled); removeEventListener("scroll", look); removeEventListener("resize", turned); };
  }, [plain]);
  useEffect(() => {
    const moved = () => { aim.current = ""; };
    for (const type of ["wheel", "touchstart", "keydown", "pointerdown"]) addEventListener(type, moved, { once: true, passive: true });
  }, []);
  // Lists arrive after the first paint and change the page height.
  useEffect(() => {
    if (turned()) { late.current = true; return; }
    journey.current?.measure(); ScrollTrigger.refresh();
    // Without travel, an address such as /#files is found again each time the page above it grows.
    if (!journey.current && aim.current) document.getElementById(aim.current)?.scrollIntoView();
  }, [announcements, files, officers]);
  // After a successful retry the button is gone, so focus moves to the heading above it.
  useEffect(() => { document.querySelectorAll<HTMLElement>("[data-retried]").forEach((el) => { if (el.querySelector("button")) return; el.removeAttribute("data-retried"); el.focus({ preventScroll: true }); }); }, [announcements, files]);

  return (
    <div className="home" inert={away}>
      <a className="skip" href="#announcements">Skip to news</a>
      <Machine facts={{ officers: officers.length, net }} sky={sky} menu={menuOpen ? (solid ? "panel" : "wires") : ""} settled={settled} place={place} shutDown={shutDown} power={power} started={showCue} within={within} portal={portal} />
      <header className="bar">
        <a href="#top" className="mark"><img src="/logo-small.webp" srcSet="/logo-68.webp 68w, /logo-small.webp 136w, /logo-204.webp 204w" sizes="max(68px, min(5.3125vw, 7.4375vh))" alt="MPC - ACEL, back to the start" width="68" height="68" /></a>
        <button type="button" className="round" aria-label="Menu" onClick={() => setMenuOpen(true)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 7h14M3 13h14" /></svg></button>
        <PartsMenu here={here} open={menuOpen} solid={solid} setOpen={setMenuOpen} choose={choose} place={place} turnOff={turnOff} />
      </header>
      <Guide here={here} plain={plain} away={away} menuOpen={menuOpen} closeMenu={closeMenu} toldMove={toldMove} />

      <main>
        <section id="top" data-part="top" className="start">
          <div className="hold">
            <h1 aria-label="Alliance of Computer Engineering Leaders"><b>A</b>lliance&nbsp;of <b>C</b>omputer <b>E</b>ngineering <b>L</b>eaders</h1>
            <button type="button" className="on-button"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.5v7M6 5.2a6.2 6.2 0 1 0 8 0" /></svg><span><span>Power on</span><span>Turn off</span></span></button>
          </div>
        </section>

        <section id="about" data-part="about" className="about" aria-label="About">
          <div className="hold"><Desktop sky={sky} events={announcements} failed={failed.news} here={here} asked={wantDates} openMenu={() => setMenuOpen(true)} turnOff={turnOff} more={enterAbout} /><Cue show={cue && here === "about"} dismiss={dropCue} plain={plain} to="#officers" /></div>
        </section>

        <div data-part="inside" className="inside" />

        {/* The scroll section measures its cards once, so it restarts if the seats change. */}
        <div key={officers.map((o) => o.id).join()}>
          <Officers officers={officers} plain={plain} />
        </div>

        <section id="work" data-part="work" className="work" aria-label="What we do">
          <div className="hold">
            <ul>
              {work.map((w, i) => (
                <li key={w.title} className={i === step ? "lit" : i < step ? "done" : undefined}>
                  <h3>{w.title}</h3>
                  <p>{w.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="announcements" data-part="announcements" className="sheet right" aria-label="News" tabIndex={-1}>
          <div className="hold">
            <div className="panel">
              <h2>News</h2>
              <button type="button" className="to-dates" onClick={openDates}>Open the calendar</button>
              <div className="reel">
                {announcements?.length ? (
                  <ul>
                    {announcements.slice(0, 12).map((a) => (
                      <li key={a.id}>
                        <time dateTime={a.date}>{showDate(a.date)}</time>
                        <h3>{a.title}</h3>
                        <p>{a.body}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>
                    {announcements ? "Nothing posted yet. Updates and event dates will appear here."
                      : failed.news ? <Failed what="News" busy={net === "ask"} retry={askNews} /> : net === "ask" && "Loading news…"}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        <Connect />

        <Shop enter={enterShop} />

        <section id="files" data-part="files" className="sheet" aria-label="Files" tabIndex={-1}>
          <div className="hold">
            <div className="panel">
              <h2>Files</h2>
              <div className="reel">
                {files?.length ? (
                  <ul>
                    {files.map((f) => (
                      <li key={f.id}>
                        <span>{f.kind}</span>
                        <h3><a href={f.href} target="_blank" rel="noreferrer">{f.title}</a></h3>
                        {f.note && <p>{f.note}</p>}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>
                    {files ? "Nothing shared yet. Reviewers, templates and forms will appear here."
                      : failed.files ? <Failed what="Files" busy={filesBusy} retry={askFiles} /> : filesBusy && "Loading files…"}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        <section id="join" data-part="join" className="join" aria-label="Join">
          <div className="hold">
            <div className="invite">
              <h2>Join the alliance</h2>
              <p>Studying computer engineering at Marikina Polytechnic College? Talk to <a href="#officers">any officer</a> or <a href="#connect">connect with us</a> to get started.</p>
            </div>
          </div>
        </section>
      </main>
      {here === "top" && !plain && <div className="cue-top"><Cue show={cue} dismiss={dropCue} plain={false} to="#about" /></div>}
      <Trace here={here} openMenu={() => setMenuOpen(true)} />
    </div>
  );
}
