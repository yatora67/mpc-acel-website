import Hero from "./components/Hero";
import Officers from "./components/Officers";
import Trace from "./components/Trace";
import { useEffect, useState } from "react";
import { about, contactLinks, loadAnnouncements, loadOfficers, seats, work, type Announcement } from "./lib/content";

const showDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric" });

export default function App() {
  const [officers, setOfficers] = useState(seats);
  const [announcements, setAnnouncements] = useState<Announcement[] | null>(null);
  const [newsFailed, setNewsFailed] = useState(false);

  useEffect(() => {
    // If this fails the page keeps showing the seats without names.
    loadOfficers().then((list) => { if (list.length) setOfficers(list); }).catch(console.error);
    loadAnnouncements().then(setAnnouncements).catch(() => setNewsFailed(true));
  }, []);

  return (
    <>
      <a className="skip" href="#announcements">Skip to announcements</a>
      <header className="bar">
        <a href="#top" className="mark">MPC - ACEL</a>
        <nav aria-label="Main">
          <a href="#about">About</a>
          <a href="#officers">Officers</a>
          <a href="#join">Join</a>
        </nav>
      </header>

      <main id="top">
        <Hero officers={officers} announcements={announcements} newsFailed={newsFailed} />

        <section id="about" className="about white">
          <Trace from={0.5} to={0.05} at={90} />
          <h2>{about}</h2>
        </section>

        <section className="work white" aria-label="What we do">
          <Trace from={0.05} to={0.05} at={0} />
          <ul>
            {work.map((w) => (
              <li key={w.title}>
                <h3>{w.title}</h3>
                <p>{w.body}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* The scroll section measures its cards once, so it restarts if the seats change. */}
        <div key={officers.map((o) => o.id).join()}>
          <Officers officers={officers} />
        </div>

        <section id="announcements" className="news">
          <Trace from={0.95} to={0.5} at={-90} />
          <h2>Announcements</h2>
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
            <p className="empty">
              {newsFailed
                ? "Announcements could not load. Refresh the page to try again."
                : announcements && "Nothing posted yet. News and event dates will appear here."}
            </p>
          )}
        </section>

        <section id="join" className="join">
          <h2>Join the<br />alliance</h2>
          <p>Studying computer engineering at MPC? Talk to any officer to get started.</p>
          {contactLinks.length > 0 && (
            <ul>
              {contactLinks.map((l) => (
                <li key={l.href}><a href={l.href}>{l.label}</a></li>
              ))}
            </ul>
          )}
          <footer>
            <span>Alliance of Computer Engineering Leaders</span>
            <a href="/admin/">Officer sign in</a>
          </footer>
        </section>
      </main>
    </>
  );
}
