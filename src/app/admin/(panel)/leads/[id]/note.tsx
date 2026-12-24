"use client";

import { useActionState } from "react";
import { addNote } from "../actions";

export function NoteForm({ id }: { id: string }) {
  const [state, act, busy] = useActionState(addNote.bind(null, id), {});
  return (
    <form action={act} className="mt-4">
      <label className="label" htmlFor="note">Add a note</label>
      <textarea id="note" name="note" rows={3} className="field" />
      <p role="alert" className="error">{state.error}</p>
      <button className="button-plain mt-3" disabled={busy}>Save note</button>
    </form>
  );
}
