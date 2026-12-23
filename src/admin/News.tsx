import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { Announcement } from "../lib/content";
import { changed, db, explain, must } from "./db";
import { Button, List, Note, useJob } from "./job";

const today = () => new Date().toLocaleDateString("en-CA");

export default function News() {
  const [list, setList] = useState<Announcement[]>();
  const [problem, setProblem] = useState("");
  const job = useJob();

  const load = useCallback(async () => {
    setProblem("");
    const { data, error } = await db.from("announcements").select("*").order("date", { ascending: false }).order("id", { ascending: false });
    if (error) setProblem(explain(error)); else setList(data);
  }, []);
  useEffect(() => { load(); }, [load]);

  function post(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form), value = (k: string) => String(f.get(k)).trim();
    job.run("send", "Posting", async () => {
      // Read again also after a failure: the answer may have got lost although it was posted.
      try { must(await db.from("announcements").insert({ title: value("title"), body: value("body"), date: value("date") })); } finally { load(); }
      form.reset();
      return "Announcement posted. It is live on the site now.";
    });
  }

  function remove(a: Announcement) {
    if (job.busy || !confirm(`Delete "${a.title}"?`)) return;
    job.run(`${a.id}`, "Deleting", async () => {
      try { changed(must(await db.from("announcements").delete().eq("id", a.id).select("id"))); } finally { await load(); }
      return "Announcement deleted.";
    });
  }

  return (
    <section>
      <h2>Announcements</h2>
      <form onSubmit={post}>
        <p>Everyone can see these. The site shows the newest 12.</p>
        <label>Title<input name="title" maxLength={120} pattern=".*\S.*" title="A few words" required /></label>
        <label>Details<textarea name="body" rows={4} maxLength={2000} /></label>
        <label>Date (marked on the calendar)<input name="date" type="date" defaultValue={today()} required /></label>
        <Button job={job}>Post announcement</Button>
        <Note job={job} />
      </form>
      <List items={list} problem={problem} retry={load} empty="Nothing posted yet." row={(a) => ({
        id: a.id, cells: [a.title, a.date],
        action: <Button job={job} name={`${a.id}`} type="button" className="plain" aria-label={`Delete ${a.title}`} onClick={() => remove(a)}>Delete</Button>,
      })} />
    </section>
  );
}
