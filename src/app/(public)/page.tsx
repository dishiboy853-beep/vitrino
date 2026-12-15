import { AdBanner } from "@/components/layout/ad-banner";
import Link from "next/link";
import { MediaGallery, type Media } from "@/components/media/media-gallery";
import { ProjectTile, type Project, type Service } from "@/components/sections/cards";
import { Testimonials, type Review } from "@/components/sections/testimonials";
import { Icon, type IconName } from "@/components/ui/icons";
import { Art } from "@/components/ui/art";
import { HeroCrystal } from "@/components/crystal/hero-crystal";
import { HeroLogo } from "@/components/ui/logo";
import { showcase } from "@/config/site";
import { getHome } from "@/lib/settings";
import { gateMedia } from "@/lib/media-gate";
import { nowMinute } from "@/lib/time";
import { list } from "@/lib/supabase";

const directions: [IconName, string, string][] = [
  ["phone", "Mobil ilovalar", "iOS va Android uchun ilovalar"],
  ["globe", "Veb-saytlar", "Zamonaviy, tezkor saytlar"],
  ["send", "Telegram botlar", "Avtomatlashtirish va savdo"],
  ["grid", "UI/UX dizayn", "Premium interfeys dizayni"],
  ["ai", "Maxsus yechimlar", "Biznesingizga mos tizimlar"],
];
const techs = ["Next.js", "React", "Flutter", "Swift", "Kotlin", "Node.js", "Python", "Supabase", "Telegram API", "AI / LLM", "Figma", "PostgreSQL"];
const steps = [["Suhbat", "Maqsad va talablarni aniqlaymiz."], ["Dizayn", "Ko‘rinish va tuzilmani kelishamiz."], ["Ishlab chiqish", "Bosqichma-bosqich yaratib, ko‘rsatib boramiz."], ["Topshirish", "Sinab, ishga tushiramiz va qo‘llab-quvvatlaymiz."]];
const faq = [["Buyurtma berish uchun hisob kerakmi?", "Ha. Google hisobingiz bilan bir bosishda kirasiz, so‘ng formani to‘ldirasiz."], ["Narx qanday belgilanadi?", "Loyiha hajmi va murakkabligiga qarab, talablarni muhokama qilgandan keyin."], ["Buyurtma holatini qanday bilaman?", "Hisobingizdagi kabinetda yoki buyurtma raqami va maxfiy kod orqali tekshirasiz."]];

export default async function HomePage() {
  const live = `status=neq.draft&published_at=lte.${nowMinute()}`;
  const [home, published, goldfit, mediaRaw, reviews, priced] = await Promise.all([
    getHome(),
    list<Project>(`projects?select=*,project_categories(name)&${live}&order=is_featured.desc,published_at.desc&limit=9`, { revalidate: 30 }),
    list<Project & { description?: string; demo_url?: string | null }>(`projects?select=*,project_categories(name)&${live}&or=(slug.ilike.*goldfit*,title.ilike.*goldfit*)&limit=1`, { revalidate: 30 }),
    list<Media>(`media_items?select=*&${live}&order=published_at.desc&limit=4`, { revalidate: 30 }),
    list<Review>("reviews?select=*&is_published=eq.true&order=created_at.desc&limit=6", { revalidate: 60 }),
    list<Service>("services?select=*&is_visible=eq.true&price_from=not.is.null&order=price_from.asc&limit=3", { revalidate: 60 }),
  ]);
  const { items: media } = await gateMedia(mediaRaw);
  const projects = published.length ? published : showcase;
  const stats: [IconName, string, string][] = [["rocket", home.stat1, home.stat1Label], ["users", home.stat2, home.stat2Label], ["star", home.stat3, home.stat3Label], ["bolt", home.stat4, home.stat4Label]];
  return (
    <>
      <section className="hero">
        <div className="stack" style={{ gap: 22 }}>
          <span className="chip" style={{ alignSelf: "start", cursor: "default" }}><span className="dot" />VITRINO — Innovation IT Studio</span>
          <h1 className="h1">Orzularingizni<br /><span className="grad">texnologiya bilan</span><br />haqiqatga aylantiramiz.</h1>
          <p style={{ maxWidth: 480, fontSize: "1.05rem" }} className="muted">{home.subtitle}</p>
          <div className="row">
            <Link href="/projects" className="btn primary">Loyihalarimizni ko‘rish <span className="knob"><Icon name="arrow" size={16} /></span></Link>
            <Link href="/contact" className="btn">Biz bilan bog‘lanish <span className="grad-icon"><Icon name="send" size={18} /></span></Link>
          </div>
        </div>
        <HeroCrystal>
          <HeroLogo />
          {[1, 2, 3].map((n) => <span key={n} className={`cry c${n}`} aria-hidden="true"><img src={`/fx/crystal${n}.webp`} alt="" width={n === 2 ? 275 : n === 1 ? 360 : 346} height={n === 2 ? 360 : n === 1 ? 300 : 360} decoding="async" /></span>)}
          <span className="float-chip c1"><Icon name="globe" size={16} />Veb</span><span className="float-chip c2"><Icon name="phone" size={16} />Mobil</span><span className="float-chip c3"><Icon name="send" size={16} />Bot</span><span className="float-chip c4"><Icon name="ai" size={16} />AI</span>
          <span className="orbit-label o1"><Icon name="globe" size={14} />Web</span><span className="orbit-label o2"><Icon name="phone" size={14} />Mobil</span><span className="orbit-label o3"><Icon name="send" size={14} />Bot</span><span className="orbit-label o4"><Icon name="ai" size={14} />AI</span>
        </HeroCrystal>
        <p className="tagline"><i aria-hidden="true" />VITRINO — kelajak siz bilan!<i aria-hidden="true" /></p>
        <div className="sparks" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ "--i": i } as React.CSSProperties} />)}</div>
        <a href="#xizmatlar" className="scroll-hint"><span />Pastga<br />aylaning</a>
      </section>
      <AdBanner placement="home" />

      <section id="xizmatlar" className="glass-row reveal" style={{ scrollMarginTop: 90 }}>
        <div className="gr-intro stack">
          <span className="eyebrow">Xizmatlar</span>
          <h2 className="h2">Bizning <span className="grad">xizmatlarimiz</span></h2>
          <p className="muted small">Siz uchun eng yaxshi yechimlarni taklif qilamiz.</p>
          <Link href="/services" className="btn sm" style={{ alignSelf: "start" }}>Barchasi <Icon name="arrow" size={14} /></Link>
        </div>
        {directions.map(([icon, title, text]) => (
          <Link key={title} href="/services" className="svc">
            <span className="grad-icon"><Icon name={icon} size={38} /></span>
            <b>{title}</b><small className="muted">{text}</small>
            <span className="tp-go" aria-hidden="true"><Icon name="arrow" size={15} /></span>
          </Link>
        ))}
      </section>

      <section id="loyihalar" className="proj-row" style={{ scrollMarginTop: 90 }}>
        <div className="stack pr-intro">
          <span className="eyebrow">Loyihalarimiz</span>
          <h2 className="h2">So‘nggi <span className="grad">loyihalarimiz</span></h2>
          <p className="muted small">Siz uchun yaratilgan eng zamonaviy loyihalar.</p>
          <Link href="/projects" className="btn primary" style={{ alignSelf: "start" }}>Barchasini ko‘rish <Icon name="arrow" size={16} /></Link>
        </div>
        {projects.slice(0, 3).map((p) => <ProjectTile key={p.id} p={p} />)}
      </section>

      {published.length > 3 && (
        <section className="section stack">
          <div><span className="eyebrow">Portfolio</span><h2 className="h2">Batafsil <span className="grad">portfolio galereyasi</span></h2></div>
          <div className="gallery-grid">{published.map((p, i) => <div key={p.id} className={i === 0 ? "gg big" : "gg"}><ProjectTile p={p} /></div>)}</div>
        </section>
      )}

      {goldfit[0] && (
        <section className="goldfit reveal card">
          <div className="gf-art">{goldfit[0].cover_url ? <img src={goldfit[0].cover_url} alt={goldfit[0].title} loading="lazy" /> : <Art kind="Mobil ilova" label={goldfit[0].title} />}</div>
          <div className="stack gf-body">
            <span className="eyebrow">Case study</span>
            <h2 className="h2">{goldfit[0].title}: <span className="grad">fitnes klubini raqamlashtirish</span></h2>
            <p className="muted">{goldfit[0].summary}</p>
            <ul className="ticks">{["Fitnes klub jarayonlarini avtomatlashtirish", "Mobil ilova", "Boshqaruv paneli (dashboard)", "A’zolarni boshqarish", "Fitnes biznesini raqamlashtirish"].map((t) => <li key={t}><Icon name="star" size={16} />{t}</li>)}</ul>
            <div className="row"><Link href={`/projects/${goldfit[0].slug}`} className="btn primary">Loyiha tafsilotlari <Icon name="arrow" size={16} /></Link>{goldfit[0].technologies?.slice(0, 4).map((t) => <span key={t} className="chip">{t}</span>)}</div>
          </div>
        </section>
      )}

      <section className="section stack">
        <div><span className="eyebrow">Nega VITRINO</span><h2 className="h2">Nega aynan <span className="grad">VITRINO</span>ni tanlashadi?</h2></div>
        <div className="why">{([["shield", "Xavfsizlik birinchi o‘rinda", "Himoyalangan kirish, ma’lumotlar nazorati va ishonchli arxitektura."], ["bolt", "Tez va sifatli", "Yengil, tezkor ishlaydigan va barcha qurilmalarga mos mahsulotlar."], ["eye", "Shaffof jarayon", "Buyurtma raqami va maxfiy kod bilan holatni istalgan vaqtda kuzatasiz."], ["send", "Telegram xabarnoma", "Buyurtma holati o‘zgarsa, Telegramda darhol xabar olasiz."], ["users", "Doimiy qo‘llab-quvvatlash", "Topshirgandan keyin ham yoningizdamiz va rivojlantiramiz."]] as [IconName, string, string][]).map(([i, t, d]) => <div key={t} className="card stack reveal"><span className="grad-icon"><Icon name={i} size={30} /></span><h3 className="h3">{t}</h3><p className="muted small">{d}</p></div>)}</div>
      </section>

      <div className="stats-cta">
        <section className="card band reveal">
          {stats.map(([icon, value, label]) => <div key={label}><span className="band-icon"><Icon name={icon} size={30} /></span><div><b>{value}</b><span className="muted small">{label}</span></div></div>)}
        </section>
        <div className="card cta-mini reveal"><p>Biz bilan bog‘laning, orzuyingizni birga amalga oshiramiz!</p><Link href="/contact" className="btn primary sm">Bog‘lanish <Icon name="arrow" size={14} /></Link></div>
      </div>

      <div className="marquee" aria-hidden="true"><div>{[...techs, ...techs].map((t, i) => <span key={i}>{t}</span>)}</div></div>

      <section className="section">
        <div className="head"><div><span className="eyebrow">Media</span><h2 className="h2">Videolar va lavhalar</h2></div><Link href="/media" className="link">Media markazi <Icon name="arrow" size={16} /></Link></div>
        <MediaGallery items={media} />
      </section>

      <section className="section two">
        <div className="stack reveal"><span className="eyebrow">Jarayon</span><h2 className="h2">VITRINO haqida</h2><p className="muted">VITRINO — g‘oyani ishlaydigan raqamli mahsulotga aylantiradigan studiya: dizayndan tortib ishga tushirishgacha.</p><Link href="/about" className="link">Batafsil <Icon name="arrow" size={16} /></Link></div>
        <ol className="stack">{steps.map(([t, d], i) => <li key={t} className="card reveal row" style={{ flexWrap: "nowrap" }}><span className="icon-box">{i + 1}</span><div><h3 className="h3">{t}</h3><p className="muted small">{d}</p></div></li>)}</ol>
      </section>

      {reviews.length > 0 && (
        <section className="section two">
          <div className="stack"><span className="eyebrow">Mijozlar fikri</span><h2 className="h2">Mijozlarimiz <span className="grad">nima deyishadi?</span></h2><p className="muted small">Bizning xizmatimiz — mijozlarimiz ishonchi va mamnuniyati.</p></div>
          <Testimonials items={reviews} />
        </section>
      )}

      {priced.length > 0 && (
        <section className="section stack">
          <div><span className="eyebrow">Narxlar</span><h2 className="h2">Xizmat <span className="grad">narxlari</span></h2></div>
          <div className="pricing">{priced.map((s) => (
            <div key={s.id} className="card stack price"><b>{s.title}</b><span className="amount">{new Intl.NumberFormat("ru-RU").format(s.price_from ?? 0)} <small>{s.currency} dan</small></span><p className="muted small">{s.summary}</p><Link href={`/order?service=${s.id}`} className="btn primary sm">Tanlash</Link></div>))}</div>
        </section>
      )}

      <section className="section stack"><h2 className="h2">Ko‘p so‘raladigan savollar</h2>{faq.map(([q, a]) => <details key={q} className="card"><summary>{q}</summary><p className="muted">{a}</p></details>)}</section>
      <section className="contact-sec card reveal">
        <div className="stack"><span className="eyebrow">Aloqa</span><h2 className="h2">Loyihangizni <span className="grad">birga boshlaymiz</span></h2><p className="muted">Buyurtma qoldiring — biz bog‘lanib, talablarni aniqlaymiz. Holatni kabinetingiz yoki Telegram orqali kuzatasiz.</p></div>
        <div className="row"><Link href="/order" className="btn primary">Buyurtma berish <Icon name="arrow" size={16} /></Link><Link href="/contact" className="btn">Bog‘lanish <Icon name="send" size={16} /></Link><Link href="/order/track" className="btn">Buyurtmani tekshirish</Link></div>
      </section>
    </>
  );
}
