import Link from "next/link";
import { MediaGallery, type Media } from "@/components/media/media-gallery";
import { OrderBanner, ProjectCard, type Project } from "@/components/sections/cards";
import { Icon, type IconName } from "@/components/ui/icons";
import { HeroLogo } from "@/components/ui/logo";
import { showcase } from "@/config/site";
import { getHome } from "@/lib/settings";
import { gateMedia } from "@/lib/media-gate";
import { nowMinute } from "@/lib/time";
import { list } from "@/lib/supabase";

const directions: [IconName, string, string][] = [["phone", "Mobil ilovalar", "Android & iOS"], ["globe", "Veb-saytlar", "Website"], ["send", "Telegram botlar", "AI Botlar"], ["ai", "AI yechimlar", "Automation"]];
const techs = ["Next.js", "React", "Flutter", "Swift", "Kotlin", "Node.js", "Python", "Supabase", "Telegram API", "AI / LLM", "Figma", "PostgreSQL"];
const steps = [["Suhbat", "Maqsad va talablarni aniqlaymiz."], ["Dizayn", "Ko‘rinish va tuzilmani kelishamiz."], ["Ishlab chiqish", "Bosqichma-bosqich yaratib, ko‘rsatib boramiz."], ["Topshirish", "Sinab, ishga tushiramiz va qo‘llab-quvvatlaymiz."]];
const faq = [["Buyurtma berish uchun hisob kerakmi?", "Ha. Google hisobingiz bilan bir bosishda kirasiz, so‘ng formani to‘ldirasiz."], ["Narx qanday belgilanadi?", "Loyiha hajmi va murakkabligiga qarab, talablarni muhokama qilgandan keyin."], ["Buyurtma holatini qanday bilaman?", "Sizga berilgan buyurtma raqami va maxfiy kod orqali tekshirasiz."]];

export default async function HomePage() {
  const now = nowMinute();
  const live = `status=neq.draft&published_at=lte.${now}`;
  const [home, published, mediaRaw, reviews] = await Promise.all([
    getHome(),
    list<Project>(`projects?select=*,project_categories(name)&${live}&order=is_featured.desc,published_at.desc&limit=3`, { revalidate: 30 }),
    list<Media>(`media_items?select=*&${live}&order=published_at.desc&limit=4`, { revalidate: 30 }),
    list<{ id: string; author_name: string; author_role: string | null; body: string; rating: number }>("reviews?select=*&is_published=eq.true&order=created_at.desc&limit=3", { revalidate: 60 }),
  ]);
  const { items: media } = await gateMedia(mediaRaw);
  const projects = published.length ? published : showcase;
  const stats: [IconName, string, string][] = [["rocket", home.stat1, home.stat1Label], ["users", home.stat2, home.stat2Label], ["star", home.stat3, home.stat3Label], ["bolt", home.stat4, home.stat4Label]];
  return (
    <>
      <section className="hero">
        <div className="stack" style={{ gap: 22 }}>
          <span className="chip" style={{ alignSelf: "start", cursor: "default" }}><span className="dot" />Innovatsion IT studiya</span>
          <h1 className="h1">G‘oyangizni<br />raqamli tajribaga<br /><span className="grad">aylantiramiz.</span></h1>
          <p style={{ maxWidth: 470, fontSize: "1.05rem" }} className="muted">{home.subtitle}</p>
          <div className="row">
            <Link href="/projects" className="btn primary">Loyihalarni ko‘rish <span className="knob"><Icon name="arrow" size={16} /></span></Link>
            <Link href="/order" className="btn">Loyiha boshlash <span className="grad-icon"><Icon name="grid" size={19} /></span></Link>
          </div>
        </div>
        <div className="hero-art"><HeroLogo /><span className="float-chip c1"><Icon name="globe" size={16} />Veb</span><span className="float-chip c2"><Icon name="phone" size={16} />Mobil</span><span className="float-chip c3"><Icon name="send" size={16} />Bot</span><span className="float-chip c4"><Icon name="ai" size={16} />AI</span></div>
        <a href="#loyihalar" className="scroll-hint"><span />Pastga<br />aylaning</a>
      </section>

      <section id="loyihalar" style={{ scrollMarginTop: 90 }}>
        <div className="head"><div><span className="eyebrow">01 — Portfolio</span><h2 className="h2">Bizning loyihalar</h2></div><Link href="/projects" className="link small">Barcha loyihalar <Icon name="arrow" size={15} /></Link></div>
        <div className="works">{projects.map((p) => <ProjectCard key={p.id} p={p} />)}</div>
      </section>

      <section className="card band reveal">
        {stats.map(([icon, value, label]) => <div key={label}><span className="band-icon"><Icon name={icon} size={30} /></span><div><b>{value}</b><span className="muted small">{label}</span></div></div>)}
      </section>

      <div className="marquee" aria-hidden="true"><div>{[...techs, ...techs].map((t, i) => <span key={i}>{t}</span>)}</div></div>

      <section className="services-row">
        <div className="stack">
          <span className="eyebrow">02 — Xizmatlar</span>
          <h2 className="h2">Xizmatlarimiz</h2>
          <p className="muted small">Biz siz uchun eng yaxshi texnologik yechimlarni taklif qilamiz.</p>
          <Link href="/services" className="btn sm" style={{ alignSelf: "start" }}>Barcha xizmatlar <Icon name="arrow" size={14} /></Link>
        </div>
        {directions.map(([icon, title, text]) => (
          <Link key={title} href="/services" className="card hover tile-service reveal"><span className="grad-icon"><Icon name={icon} size={40} /></span><b>{title}</b><span className="muted small">({text})</span></Link>
        ))}
      </section>

      <section className="section">
        <div className="head"><div><span className="eyebrow">03 — Media</span><h2 className="h2">Videolar va lavhalar</h2></div><Link href="/media" className="link">Media markazi <Icon name="arrow" size={16} /></Link></div>
        <MediaGallery items={media} />
      </section>

      <section className="section two">
        <div className="stack reveal"><span className="eyebrow">04 — Jarayon</span><h2 className="h2">VITRINO haqida</h2><p className="muted">VITRINO — g‘oyani ishlaydigan raqamli mahsulotga aylantiradigan studiya: dizayndan tortib ishga tushirishgacha.</p><Link href="/about" className="link">Batafsil <Icon name="arrow" size={16} /></Link></div>
        <ol className="stack">{steps.map(([t, d], i) => <li key={t} className="card reveal row" style={{ flexWrap: "nowrap" }}><span className="icon-box">{i + 1}</span><div><h3 className="h3">{t}</h3><p className="muted small">{d}</p></div></li>)}</ol>
      </section>

      {reviews.length > 0 && (
        <section className="section">
          <h2 className="h2 head">Mijozlar sharhlari</h2>
          <div className="grid">{reviews.map((r) => <figure key={r.id} className="card stack reveal"><span aria-label={`Baho ${r.rating}`} className="grad">{"★".repeat(r.rating)}</span><blockquote>{r.body}</blockquote><figcaption className="muted small">{r.author_name}{r.author_role ? ` · ${r.author_role}` : ""}</figcaption></figure>)}</div>
        </section>
      )}

      <section className="section stack"><h2 className="h2">Ko‘p so‘raladigan savollar</h2>{faq.map(([q, a]) => <details key={q} className="card"><summary>{q}</summary><p className="muted">{a}</p></details>)}</section>
      <OrderBanner />
    </>
  );
}
