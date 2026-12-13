"use client";
import { useFormStatus } from "react-dom";

// Bosilgan zahoti "..." holatiga o'tadi: foydalanuvchi bosilganini darhol ko'radi va ikki marta bosmaydi.
export function SubmitButton({ children, className = "btn", ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const { pending } = useFormStatus();
  return <button {...rest} className={pending ? `${className} busy` : className} disabled={pending || rest.disabled} aria-busy={pending}>{pending ? <><span className="spin" aria-hidden="true" />Kuting…</> : children}</button>;
}
