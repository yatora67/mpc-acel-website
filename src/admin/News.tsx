import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { Announcement } from "../lib/content";
import { db, explain } from "./db";

const today = () => new Date().toLocaleDateString("en-CA");

export default function News() {
  const [list, setList] = useState<Announcement[]>([]);
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await db.from("announcements").select("*").order("date", { ascending: false }).order("id", { ascending: false });
    if (error) setNote(explain(error)); else setList(data);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function post(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const { error } = await db.from("announcements").insert({ title: String(f.get("title")), body: String(f.get("body")), date: String(f.get("date")) });
    setNote(error ? explain(error) : "Announcement posted.");
    if (!error) { form.reset(); load(); }
  }

  async function remove(a: Announcement) {
    if (!confirm(`Delete "${a.title}"?`)) return;
    const { error } = await db.from("announcements").delete().eq("id", a.id);
    setNote(error ? explain(error) : "Announcement deleted.");
    load();
  }

  return (
    <section>
      <h2>Announcements</h2>
      <form onSubmit={post}>
        <label>Title<input name="title" maxLength={120} required /></label>
        <label>Details<textarea name="body" rows={4} maxLength={2000} /></label>
        <label>Date<input name="date" type="date" defaultValue={today()} required /></label>
        <button>Post announcement</button>
        <p role="status">{note}</p>
      </form>
      <ul className="list">
        {list.map((a) => (
          <li key={a.id}>
            <span>{a.title}</span><span>{a.date}</span>
            <button type="button" className="plain" onClick={() => remove(a)}>Delete</button>
          </li>
        ))}
      </ul>
    </section>
  );
}
