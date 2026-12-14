// Telegram buyruqlarini ajratadi: "/status VT-1 KOD" -> { cmd: "status", args: ["VT-1","KOD"] }
export function parseCommand(text: string) {
  const m = text.trim().match(/^\/([a-z_]{1,32})(?:@\w+)?(?:\s+([\s\S]*))?$/i);
  return m ? { cmd: m[1].toLowerCase(), args: (m[2] ?? "").trim().split(/\s+/).filter(Boolean).slice(0, 4) } : null;
}
export const BOT_TOKEN = /^\d{6,12}:[A-Za-z0-9_-]{30,60}$/;
