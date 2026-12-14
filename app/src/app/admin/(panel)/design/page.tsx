import { homeDefaults, type HomeSettings } from "@/config/site";
import { saveHome } from "@/features/admin/actions";
import { requireAdmin } from "@/lib/auth";
import { getHome } from "@/lib/settings";

const labels: Record<keyof HomeSettings, string> = {
  subtitle: "Hero tavsifi", stat1: "1-raqam", stat1Label: "1-izoh", stat2: "2-raqam", stat2Label: "2-izoh", stat3: "3-raqam", stat3Label: "3-izoh",
  stat4: "4-raqam", stat4Label: "4-izoh", seoTitle: "SEO sarlavha", seoDescription: "SEO tavsif",
};

export default async function DesignPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin();
  const home = await getHome();
  return (
    <div className="stack page" style={{ maxWidth: 760 }}>
      <h1 className="h2">Sayt dizayni va SEO</h1>
      {(await searchParams).saved && <p className="toast" role="status">Nashr qilindi ✅</p>}
      <form action={saveHome} className="card stack">
        {(Object.keys(homeDefaults) as (keyof HomeSettings)[]).map((k) => <label key={k} className="field">{labels[k]}<input name={k} defaultValue={home[k]} maxLength={300} /></label>)}
        <button className="btn primary">Saqlash va nashr qilish</button>
      </form>
    </div>
  );
}
