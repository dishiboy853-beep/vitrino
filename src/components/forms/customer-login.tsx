import { appleEnabled } from "@/lib/customer";

const G = "M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 01-2 3v2.5h3.2c1.9-1.7 3-4.300 3-7.300zM12 22c2.700 0 5-.9 6.600-2.400l-3.200-2.500c-.9.600-2 1-3.400 1-2.600 0-4.800-1.800-5.600-4.100H3.100v2.600A10 10 0 0012 22zM6.400 13.900a6 6 0 010-3.800V7.500H3.100a10 10 0 000 9zM12 5.900c1.500 0 2.800.5 3.800 1.500l2.800-2.800A10 10 0 003.100 7.500l3.300 2.600C7.200 7.700 9.400 5.900 12 5.900z";
const A = "M16.400 12.800c0-2.300 1.900-3.400 2-3.500-1.100-1.600-2.800-1.800-3.400-1.800-1.400-.1-2.800.9-3.500.9s-1.800-.8-3-.8c-1.500 0-3 .9-3.800 2.300-1.600 2.800-.4 7 1.200 9.300.8 1.100 1.700 2.400 2.900 2.300 1.200 0 1.600-.7 3-.7s1.800.7 3 .7c1.300 0 2.100-1.100 2.800-2.200.9-1.300 1.300-2.500 1.300-2.600-.1 0-2.500-1-2.500-3.900zM14.100 5.900c.6-.8 1.100-1.800.9-2.900-.9 0-2 .6-2.700 1.400-.6.700-1.100 1.800-1 2.800 1 .1 2-.5 2.800-1.300z";

export function CustomerLogin({ error, why, next = "/account", title = "Avval hisobingizga kiring" }: { error?: boolean; why?: string; next?: string; title?: string }) {
  return (
    <div className="card stack login-card">
      <h2 className="h2">{title}</h2>
      <p className="muted">Videolar, loyihalar va buyurtma uchun telefoningizdagi Google{appleEnabled() ? " yoki Apple" : ""} hisobingiz bilan kiring. Parol yozish shart emas.</p>
      {error && <p className="toast error" role="alert">Kirish bajarilmadi{why ? ` (kod: ${why.replace(/[^a-z0-9_]/gi, "").slice(0, 40)})` : ""}. Qaytadan urinib ko‘ring.</p>}
      <a className="btn social" href={`/auth/start?provider=google&next=${encodeURIComponent(next)}`}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d={G} /></svg>Google bilan kirish</a>
      {appleEnabled() && <a className="btn social" href={`/auth/start?provider=apple&next=${encodeURIComponent(next)}`}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d={A} /></svg>Apple bilan kirish</a>}
      <p className="muted small">Buyurtmalarni kuzatish uchun kirish shart emas — faqat raqam va kod kerak.</p>
    </div>
  );
}
