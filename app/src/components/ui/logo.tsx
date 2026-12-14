export function Logo({ text = true }: { text?: boolean }) {
  return (
    <span className="brand">
      <svg width="30" height="28" viewBox="0 0 30 28" aria-hidden="true">
        <path d="M0 1h9l6 17-5 9z" fill="#6d3df2" /><path d="M30 1h-9L10 27h9z" fill="#c4a0ff" />
      </svg>
      {text && <span>VITRINO</span>}
    </span>
  );
}

export function HeroLogo() {
  return (
    <svg className="orb" viewBox="0 0 520 440" role="img" aria-label="VITRINO logotipi">
      <defs>
        <linearGradient id="vt-a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e3d6ff" stopOpacity=".95" /><stop offset=".45" stopColor="#6d3df2" stopOpacity=".8" /><stop offset="1" stopColor="#0b2368" stopOpacity=".95" /></linearGradient>
        <linearGradient id="vt-b" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f1eaff" /><stop offset=".35" stopColor="#c4a0ff" stopOpacity=".85" /><stop offset="1" stopColor="#5326c9" stopOpacity=".9" /></linearGradient>
        <linearGradient id="vt-line"><stop offset="0" stopColor="#6d3df2" stopOpacity="0" /><stop offset=".5" stopColor="#c4a0ff" /><stop offset="1" stopColor="#d16bff" stopOpacity=".2" /></linearGradient>
        <radialGradient id="vt-glow"><stop offset="0" stopColor="#a07bff" stopOpacity=".75" /><stop offset="1" stopColor="#a07bff" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx="260" cy="384" rx="250" ry="56" fill="url(#vt-glow)" />
      <path d="M45 372c0 24 96 44 215 44s215-20 215-44v14c0 24-96 44-215 44S45 410 45 386z" fill="#1a0a4a" />
      <ellipse cx="260" cy="372" rx="215" ry="43" fill="#120a2e" stroke="#8a5cff" strokeWidth="2" />
      <ellipse cx="260" cy="364" rx="160" ry="30" fill="#1b0f4d" stroke="#b48cff" strokeWidth="3" />
      <ellipse cx="260" cy="358" rx="105" ry="18" fill="#2a1680" stroke="#e3d6ff" strokeWidth="1.5" />
      <ellipse className="orbit" cx="260" cy="205" rx="255" ry="92" transform="rotate(-11 260 205)" />
      <g className="float">
        <path d="M112 92h92l76 170 6 74-48-8z" fill="#1a0a4a" opacity=".85" />
        <path d="M88 78q-10 0-6 12l130 238q6 12 20 12h30q14 0 8-14L180 90q-5-12-20-12z" fill="url(#vt-a)" stroke="#d8c4ff" strokeWidth="3" />
        <path d="M356 50q-12 0-18 14L232 326q-6 14 8 14h32q14 0 21-12L450 66q9-16-10-16z" fill="url(#vt-b)" stroke="#efe7ff" strokeWidth="3" />
        <path d="M368 64h58L282 312M100 90h56l96 218" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="3" strokeLinecap="round" />
      </g>
      <ellipse className="orbit" cx="260" cy="238" rx="235" ry="68" transform="rotate(8 260 238)" />
      {[[22, 262], [96, 306], [478, 150], [430, 292], [262, 18]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="3.5" fill="#ddd0ff" className="spark" />)}
    </svg>
  );
}
