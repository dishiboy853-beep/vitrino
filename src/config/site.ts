// Standart matnlar va maketdagi namunalar. Admin panel → "Sayt dizayni" orqali o'zgartiriladi.
export const homeDefaults = {
  subtitle: "Mobil ilovalar, veb-saytlar, Telegram botlar va AI yechimlar — biznesingiz uchun puxta texnologik yechimlar.",
  // DIQQAT: bu raqamlar maketdan olingan. Saytni ochishdan oldin haqiqiylariga almashtiring.
  stat1: "100+", stat1Label: "Muvaffaqiyatli loyihalar",
  stat2: "50+", stat2Label: "Mamnun mijozlar",
  stat3: "99%", stat3Label: "Mijozlar ishonchi",
  stat4: "24/7", stat4Label: "Qo‘llab-quvvatlash",
  seoTitle: "VITRINO — Digital Studio",
  seoDescription: "Mobil ilovalar, veb-saytlar, Telegram botlar va AI yechimlar.",
};
export type HomeSettings = typeof homeDefaults;

// Bazada nashr qilingan loyiha bo'lmaguncha ko'rsatiladi.
const demo = (slug: string, title: string, category: string, summary: string) => ({
  id: slug, slug, title, summary, cover_url: null, technologies: [] as string[], project_categories: { name: category },
  description: summary, demo_url: null, github_url: null, video_url: null, seo_title: null, seo_description: null,
});
export const showcase = [
  demo("nova", "NOVA", "Mobil ilova", "Zamonaviy mobil ilova — yangi imkoniyatlar."),
  demo("camerauz", "CAMERAUZ", "Veb-sayt", "Professional foto va video platforma."),
  demo("vitrino-bot", "VITRINO Bot", "Telegram bot", "Aqlli bot — qulay yordamchi."),
];
