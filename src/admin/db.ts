import { createClient } from "@supabase/supabase-js";
import { SUPABASE_KEY, SUPABASE_URL } from "../lib/config";

export const db = createClient(SUPABASE_URL, SUPABASE_KEY);

export type Access = { email: string; officer_id: number | null; is_admin: boolean };

/** Turns database errors into something an officer can act on. */
export function explain(error: { message: string; code?: string }) {
  if (/invalid login/i.test(error.message)) return "That email and password do not match. Check both and try again.";
  if (/fetch/i.test(error.message)) return "Could not reach the server. Check your connection and try again.";
  if (error.code === "23514") return "Something is not in the right format. Links must start with https://.";
  if (error.code === "23505") return "That email is already on the list.";
  if (error.code === "42501") return "Your account is not allowed to change this.";
  return error.message;
}
