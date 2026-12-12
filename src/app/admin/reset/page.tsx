import Link from "next/link";
import { PasswordForm } from "@/components/admin/password-form";

export default function ResetPage() {
  return <main className="auth"><div className="stack" style={{ alignItems: "center", width: "100%" }}><PasswordForm fromLink /><Link href="/admin/login" className="link small">Kirish sahifasi</Link></div></main>;
}
