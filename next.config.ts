import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Reel (kinodan video kesish): ffmpeg dasturi va shrift serverga qo'shib yuboriladi
  outputFileTracingIncludes: { "/api/bf/[id]": ["./node_modules/ffmpeg-static/ffmpeg", "./assets/reel-font.ttf"] },
  // Buyurtma fayli (5 MB) server amali orqali o'tadi.
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  async headers() {
    return [
      {
        source: "/((?!tg/).*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=()" },
        ],
      },
      {
        // Telegram Mini App sahifasi Telegram ichida (iframe) ochiladi
        source: "/tg/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Content-Security-Policy", value: "frame-ancestors https://web.telegram.org https://*.telegram.org https://telegram.org" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
