import type { Metadata } from "next";
import { Manrope, Sora } from "next/font/google";
import { getHome } from "@/lib/settings";
import "@/styles/globals.css";

const manrope = Manrope({ subsets: ["latin", "latin-ext"], variable: "--font-manrope" });
const sora = Sora({ subsets: ["latin", "latin-ext"], variable: "--font-display", weight: ["600", "700", "800"] });

export async function generateMetadata(): Promise<Metadata> {
  const home = await getHome();
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
    title: { default: home.seoTitle, template: "%s · VITRINO" },
    description: home.seoDescription,
    openGraph: { siteName: "VITRINO", type: "website", locale: "uz_UZ" },
  };
}

// Chizilishidan oldin saqlangan mavzu qo'llanadi. Standart: qorong'i.
const themeScript = `(function(){var t;try{t=localStorage.getItem("theme")}catch(e){}
document.documentElement.dataset.theme=t==="light"?"light":"dark"})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uz" className={`${manrope.variable} ${sora.variable}`} data-theme="dark" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>{children}</body>
    </html>
  );
}
