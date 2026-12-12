"use client";
import { useState, useTransition } from "react";
import { toggleFavorite } from "@/features/customer/actions";

export function FavButton({ kind, id, initial }: { kind: "project" | "media"; id: string; initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <button type="button" className={on ? "chip on fav" : "chip fav"} aria-pressed={on} disabled={pending}
      onClick={() => start(async () => { const r = await toggleFavorite(kind, id); if (r !== null) setOn(r); })}>
      {on ? "♥ Saqlangan" : "♡ Saqlash"}
    </button>
  );
}
