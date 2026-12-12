"use client";
import { useActionState, useRef } from "react";
import { sendCustomerMessage, type ChatState } from "@/features/customer/actions";

export function ChatForm({ orderId }: { orderId: string }) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState(async (prev: ChatState, form: FormData) => {
    const r = await sendCustomerMessage(orderId, prev, form);
    if (r.ok) ref.current?.reset();
    return r;
  }, {} as ChatState);
  return (
    <form ref={ref} action={action} className="stack">
      <div className="row" style={{ flexWrap: "nowrap" }}>
        <input className="input" name="body" required maxLength={2000} placeholder="Xabar yozing..." aria-label="Xabar" />
        <button className="btn primary" disabled={pending}>{pending ? "..." : "Yuborish"}</button>
      </div>
      {state.error && <p className="error" role="alert">{state.error}</p>}
    </form>
  );
}
