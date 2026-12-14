import { SubmitButton } from "@/components/ui/submit-button";
import { saveFlags } from "@/features/admin/extra-actions";
import { requireAdmin } from "@/lib/auth";
import { flagDefaults, type Flags } from "@/lib/flags";
import { list } from "@/lib/supabase";

export default async function SiteMode({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { token } = await requireAdmin();
  const [row] = await list<{ value: Partial<Flags> }>("site_settings?select=value&key=eq.flags&scope=eq.published", { token });
  const f = { ...flagDefaults, ...row?.value };
  return (
    <div className="stack page">
      <h1 className="h2">Sayt rejimi</h1>
      {(await searchParams).saved && <p className="toast" role="status">Saqlandi ✅ (sayt 15 soniyada yangilanadi)</p>}
      <form action={saveFlags} className="card stack">
        <label className="check"><input type="checkbox" name="maintenance" defaultChecked={f.maintenance} /><span><b>Texnik ishlar rejimi</b><br /><small className="muted">Yoqilsa, mehmonlar "tez orada qaytamiz" sahifasini ko‘radi. Siz (admin) saytni odatdagidek ko‘rasiz.</small></span></label>
        <label className="field">E’lon banneri (saytning eng tepasida)<input name="announcement" maxLength={200} defaultValue={f.announcement} placeholder="Masalan: Yangi yil chegirmasi — 20%" /></label>
        <label className="field">Banner havolasi (ixtiyoriy)<input name="announcement_url" maxLength={300} defaultValue={f.announcement_url} placeholder="https://... yoki /order" /></label>
        <SubmitButton className="btn primary" >Saqlash</SubmitButton>
      </form>
    </div>
  );
}
