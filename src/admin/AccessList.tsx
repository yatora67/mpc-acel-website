import { useState, type FormEvent } from "react";
import type { Officer } from "../lib/content";
import { db, explain, type Access } from "./db";

type Props = { list: Access[]; officers: Officer[]; me: string; onChange: () => void };

export default function AccessList({ list, officers, me, onChange }: Props) {
  const [note, setNote] = useState("");
  const title = (id: number | null) => {
    const o = officers.find((x) => x.id === id);
    return o ? o.name ?? o.position : "No card";
  };

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const { error } = await db.from("access").insert({
      email: String(f.get("email")).trim().toLowerCase(),
      officer_id: Number(f.get("officer")) || null,
      is_admin: f.get("admin") === "on",
    });
    setNote(error ? explain(error) : "Added. They also need an account: see the README for how to create one.");
    if (!error) { form.reset(); onChange(); }
  }

  async function remove(a: Access) {
    if (!confirm(`Stop ${a.email} from editing?`)) return;
    const { error } = await db.from("access").delete().eq("email", a.email);
    setNote(error ? explain(error) : `${a.email} can no longer edit.`);
    onChange();
  }

  return (
    <section>
      <h2>Who can edit</h2>
      <form onSubmit={add}>
        <label>Email<input name="email" type="email" required /></label>
        <label>Their card
          <select name="officer" defaultValue="">
            <option value="">No card</option>
            {officers.map((o) => <option key={o.id} value={o.id}>{o.position}{o.name ? `: ${o.name}` : ""}</option>)}
          </select>
        </label>
        <label className="check"><input name="admin" type="checkbox" /> Admin: can edit every card and post announcements</label>
        <button>Add person</button>
        <p role="status">{note}</p>
      </form>
      <ul className="list">
        {list.map((a) => (
          <li key={a.email}>
            <span>{a.email}</span><span>{title(a.officer_id)}{a.is_admin ? ", admin" : ""}</span>
            {a.email !== me && <button type="button" className="plain" onClick={() => remove(a)}>Remove</button>}
          </li>
        ))}
      </ul>
    </section>
  );
}
