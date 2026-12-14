"use client";
import { useState } from "react";
import { SubmitButton } from "@/components/ui/submit-button";
import { replies } from "@/config/replies";

export function ReplyBox({ action }: { action: (form: FormData) => Promise<void> }) {
  const [text, setText] = useState("");
  return (
    <form action={async (fd) => { await action(fd); setText(""); }} className="stack">
      <div className="row">{replies.map(([label, body]) => <button key={label} type="button" className="chip" onClick={() => setText(body)}>{label}</button>)}</div>
      <div className="row" style={{ flexWrap: "nowrap" }}>
        <input className="input" name="body" required maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Javob yozing yoki shablon tanlang..." aria-label="Javob" />
        <SubmitButton className="btn primary">Yuborish</SubmitButton>
      </div>
    </form>
  );
}
