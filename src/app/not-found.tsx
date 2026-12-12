import Link from "next/link";

export default function NotFound() {
  return (
    <main className="wrap section stack" style={{ alignItems: "center", textAlign: "center" }}>
      <p className="h1 grad">404</p>
      <h1 className="h2">Sahifa topilmadi</h1>
      <Link href="/" className="btn primary">Bosh sahifaga qaytish</Link>
    </main>
  );
}
