import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef, useState } from "react";
import Machine from "./components/Machine";
import Officers from "./components/Officers";
import { useSky } from "./lib/sky";
import { navigate } from "./lib/navigate";
import { about, contactLinks, loadAnnouncements, loadFiles, loadOfficers, seats, work, type Announcement, type SharedFile } from "./lib/content";

gsap.registerPlugin(ScrollTrigger);

const showDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric" });

const menu = [["about", "About"], ["officers", "Officers"], ["work", "Work"], ["announcements", "News"], ["files", "Files"], ["join", "Join"]];
/** The computer part shown for each section. */
const parts: Record<string, string> = {
  top: "Power", about: "Monitor", inside: "Case", officers: "Processor", work: "Memory", announcements: "Network card", files: "Storage drive", join: "USB port",
};

export default function App() {
  const [officers, setOfficers] = useState(seats);
  const [announcements, setAnnouncements] = useState<Announcement[] | null>(null);
  const [files, setFiles] = useState<SharedFile[] | null>(null);
  const [newsFailed, setNewsFailed] = useState(false);
  const [filesFailed, setFilesFailed] = useState(false);
  const [here, setHere] = useState("top");
  const [step, setStep] = useState(0);
  const [sound, setSound] = useState(false);
  const stopSound = useRef<ReturnType<typeof import("./lib/sound").startHum>>(undefined);

  async function toggleSound() {
    if (stopSound.current) { stopSound.current.stop(); stopSound.current = undefined; return setSound(false); }
    const { startHum } = await import("./lib/sound");
    const hum = startHum(); hum.rain(sky.rain); stopSound.current = hum; setSound(true);
  }

  useEffect(() => {
    // If this fails the page keeps showing the seats without names.
    loadOfficers().then((list) => { if (list.length) setOfficers(list); }).catch(console.error);
    loadAnnouncements().then(setAnnouncements).catch(() => setNewsFailed(true));
    loadFiles().then(setFiles).catch(() => setFilesFailed(true));
  }, []);

  const sky = useSky();
  useEffect(() => stopSound.current?.rain(sky.rain), [sky.rain]);
  const journey = useRef<ReturnType<typeof navigate>>(undefined);
  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const start = () => {
      journey.current?.end(); journey.current = undefined;
      if (!still.matches) journey.current = navigate((part, n) => { setHere(part); setStep(n); });
    };
    start();
    // With reduced motion the page is an ordinary one, so only the menu needs to know where we are.
    const plain = () => { if (still.matches) setHere(Array.from(document.querySelectorAll<HTMLElement>("[data-part]")).filter((e) => e.offsetHeight && e.getBoundingClientRect().top < innerHeight * 0.5).at(-1)?.dataset.part ?? "top"); };
    addEventListener("scroll", plain, { passive: true }); still.addEventListener("change", start);
    return () => { journey.current?.end(); removeEventListener("scroll", plain); still.removeEventListener("change", start); };
  }, []);
  // Lists arrive after the first paint and change the page height.
  useEffect(() => { journey.current?.measure(); ScrollTrigger.refresh(); }, [announcements, files]);

  return (
    <>
      <a className="skip" href="#announcements">Skip to announcements</a>
      <Machine facts={{ officers: officers.length, news: announcements?.length ?? 0, files: files?.length ?? 0 }} sky={sky} />
      <header className="bar">
        <a href="#top" className="mark"><img src="/logo-small.webp" alt="" width="44" height="44" /><span>MPC - ACEL</span></a>
        <nav aria-label="Main">
          {menu.map(([id, label]) => <a key={id} href={`#${id}`} aria-current={here === id ? "true" : undefined}>{label}</a>)}
        </nav>
      </header>
      <div className="status">
        <p aria-hidden="true">{parts[here]}</p>
        <p className="sky"><span>{sky.text.split(", ")[0]}, </span>{sky.text.split(", ").slice(1).join(", ")}</p>
        <button type="button" aria-pressed={sound} onClick={toggleSound}>Sound {sound ? "on" : "off"}</button>
      </div>

      <main>
        <section id="top" data-part="top" className="start">
          <div className="hold">
            <h1>Alliance of Computer Engineering Leaders</h1>
            <a href="#about" className="on-button" data-slow="true">Power on</a>
          </div>
        </section>

        <section id="about" data-part="about" className="about">
          <div className="hold"><h2>{about}</h2></div>
        </section>

        <div data-part="inside" className="inside" />

        {/* The scroll section measures its cards once, so it restarts if the seats change. */}
        <div key={officers.map((o) => o.id).join()}>
          <Officers officers={officers} />
        </div>

        <section id="work" data-part="work" className="work" aria-label="What we do">
          <div className="hold">
            <ul>
              {work.map((w, i) => (
                <li key={w.title} className={i === step ? "lit" : undefined}>
                  <h3>{w.title}</h3>
                  <p>{w.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="announcements" data-part="announcements" className="sheet right">
          <div className="hold">
            <div className="panel">
              <h2>Announcements</h2>
              <div className="reel">
                {announcements?.length ? (
                  <ul>
                    {announcements.map((a) => (
                      <li key={a.id}>
                        <time dateTime={a.date}>{showDate(a.date)}</time>
                        <h3>{a.title}</h3>
                        <p>{a.body}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>
                    {newsFailed
                      ? "Announcements could not load. Refresh the page to try again."
                      : announcements && "Nothing posted yet. News and event dates will appear here."}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        <section id="files" data-part="files" className="sheet">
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
                    {filesFailed
                      ? "Files could not load. Refresh the page to try again."
                      : files && "Nothing shared yet. Reviewers, templates and forms will appear here."}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        <section id="join" data-part="join" className="join">
          <div className="hold">
            <div className="invite">
              <h2>Join the alliance</h2>
              <p>Studying computer engineering at Marikina Polytechnic College? Talk to any officer to get started.</p>
              {contactLinks.length > 0 && (
                <ul>
                  {contactLinks.map((l) => (
                    <li key={l.href}><a href={l.href}>{l.label}</a></li>
                  ))}
                </ul>
              )}
            </div>
            <footer>
              <a href="/admin/">Officer sign in</a>
            </footer>
          </div>
        </section>
      </main>
    </>
  );
}
