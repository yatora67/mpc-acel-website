import type { Session } from "@supabase/supabase-js";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { Officer } from "../lib/content";
import AccessList from "./AccessList";
import CardForm from "./CardForm";
import { db, explain, type Access } from "./db";
import Monitor from "./Monitor";
import News from "./News";

export default function Admin() {
  const [intro, setIntro] = useState(() => !window.location.hash && !window.location.search);
  const finish = useCallback(() => {
    setIntro(false);
    requestAnimationFrame(() => {
      window.scrollTo(0, 0);
      document.querySelector("main")?.focus();
    });
  }, []);
  const [session, setSession] = useState<Session | null | undefined>();

  useEffect(() => {
    const { data } = db.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  return (
    <>
      <header>
        <a href="/">MPC - ACEL</a>
        {!intro && <button type="button" className="plain replay" onClick={() => {
          window.scrollTo(0, 0);
          setIntro(true);
        }}>3D monitor</button>}
        {session && <button type="button" className="plain" onClick={() => db.auth.signOut({ scope: "local" })}>Sign out</button>}
      </header>
      {intro && <Monitor finish={finish} />}
      <main hidden={intro} tabIndex={-1}>
        {session === undefined ? <p>Loading</p> : session ? <Desk key={session.user.id} email={session.user.email!.toLowerCase()} /> : <SignIn />}
      </main>
    </>
  );
}

function SignIn() {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    const { error } = await db.auth.signInWithPassword({ email: String(f.get("email")).trim(), password: String(f.get("password")) });
    setBusy(false);
    setNote(error ? explain(error) : "");
  }

  return (
    <form onSubmit={submit} className="narrow">
      <h1>Officer sign in</h1>
      <label>Email<input name="email" type="email" autoComplete="username" required /></label>
      <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
      <button disabled={busy}>Sign in</button>
      <p role="status">{note}</p>
      <p>No account yet, or forgot your password? Ask the site admin.</p>
    </form>
  );
}

function Desk({ email }: { email: string }) {
  const [officers, setOfficers] = useState<Officer[]>();
  const [access, setAccess] = useState<Access[]>([]);
  const [picked, setPicked] = useState<number>();
  const [problem, setProblem] = useState("");

  const load = useCallback(async () => {
    const [o, a] = await Promise.all([
      db.from("officers").select("*").order("sort").order("id"),
      db.from("access").select("*").order("email"),
    ]);
    const error = o.error ?? a.error;
    if (error) return setProblem(explain(error));
    setProblem("");
    setAccess(a.data as Access[]);
    setOfficers(o.data as Officer[]);
  }, []);
  useEffect(() => { load(); }, [load]);

  if (problem) return <p role="alert">{problem}</p>;
  if (!officers) return <p>Loading</p>;

  const me = access.find((a) => a.email === email);
  const isAdmin = !!me?.is_admin;
  const current = officers.find((o) => o.id === (isAdmin ? picked ?? me?.officer_id ?? officers[0]?.id : me?.officer_id));

  if (!isAdmin && !current)
    return (
      <div className="narrow">
        <h1>No card yet</h1>
        <p>{email} is signed in, but it is not linked to an officer card. Ask the site admin to add this email.</p>
      </div>
    );

  return (
    <>
      <section>
        <h1>{isAdmin ? "Officer cards" : "Your card"}</h1>
        {isAdmin && (
          <label>Card to edit
            <select value={current?.id} onChange={(e) => setPicked(+e.target.value)}>
              {officers.map((o) => <option key={o.id} value={o.id}>{o.position}{o.name ? `: ${o.name}` : ""}</option>)}
            </select>
          </label>
        )}
        {current && <CardForm key={current.id} officer={current} isAdmin={isAdmin} onSaved={load} />}
      </section>
      {isAdmin && <News />}
      {isAdmin && <AccessList list={access} officers={officers} me={email} onChange={load} />}
      <Password />
    </>
  );
}

function Password() {
  const [note, setNote] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const { error } = await db.auth.updateUser({ password: String(new FormData(form).get("password")) });
    setNote(error ? explain(error) : "Password changed.");
    if (!error) form.reset();
  }
  return (
    <section>
      <h2>Change password</h2>
      <form onSubmit={submit}>
        <label>New password<input name="password" type="password" autoComplete="new-password" minLength={10} required /></label>
        <button>Change password</button>
        <p role="status">{note}</p>
      </form>
    </section>
  );
}
