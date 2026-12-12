// Loyiha kartalari uchun chizilgan illyustratsiyalar (muqova rasmi yo'q bo'lsa).
export function Art({ kind, label }: { kind: string; label: string }) {
  const id = `g-${label.replace(/\W/g, "")}`;
  return (
    <svg viewBox="0 0 200 180" className="pic" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6fe0ff" /><stop offset=".5" stopColor="#1668ff" /><stop offset="1" stopColor="#0a1c52" /></linearGradient>
      </defs>
      <ellipse cx="105" cy="162" rx="80" ry="12" fill="#168bff" opacity=".3" />
      {/mobil/i.test(kind) ? (
        <g transform="rotate(14 105 90)">
          <rect x="66" y="8" width="78" height="158" rx="16" fill="#050b1c" stroke="#8fb4ff" strokeWidth="2" />
          <rect x="91" y="15" width="28" height="7" rx="3.5" fill="#1b2747" />
          <circle cx="105" cy="74" r="20" fill={`url(#${id})`} />
          <text x="105" y="122" textAnchor="middle" fill="#fff" fontSize="17" fontWeight="800">{label.slice(0, 8)}</text>
        </g>
      ) : /veb|sayt/i.test(kind) ? (
        <g>
          <rect x="30" y="32" width="150" height="100" rx="8" fill="#050b1c" stroke="#8fb4ff" strokeWidth="2" />
          <text x="46" y="86" fill="#fff" fontSize="12" fontWeight="800">{label.slice(0, 10)}</text>
          <rect x="130" y="62" width="40" height="34" rx="6" fill={`url(#${id})`} /><circle cx="150" cy="79" r="11" fill="#06122e" stroke="#bfeaff" strokeWidth="3" />
          <path d="M12 140h186l-12 12H24z" fill="#33466f" />
        </g>
      ) : /bot/i.test(kind) ? (
        <g>
          <path d="M105 16v20" stroke="#8fe6ff" strokeWidth="4" /><circle cx="105" cy="14" r="6" fill="#28d7ff" />
          <rect x="56" y="36" width="98" height="76" rx="34" fill="#dce8ff" />
          <rect x="68" y="52" width="74" height="44" rx="21" fill="#071331" />
          <circle cx="90" cy="73" r="8" fill="#28d7ff" /><circle cx="120" cy="73" r="8" fill="#28d7ff" />
          <path d="M68 160c0-32 14-44 37-44s37 12 37 44z" fill={`url(#${id})`} />
          <circle cx="164" cy="132" r="25" fill="#1d96f0" /><path d="M150 132l27-11-6 25-8-7-5 5v-9l11-10-14 9z" fill="#fff" />
        </g>
      ) : (
        <g>
          <path d="M105 22l76 42-76 42-76-42z" fill={`url(#${id})`} stroke="#9fe3ff" strokeWidth="2" />
          <path d="M29 64v44l76 44v-46zM181 64v44l-76 44v-46z" fill="#0d2260" stroke="#3f8cff" strokeWidth="2" />
          <text x="105" y="74" textAnchor="middle" fill="#fff" fontSize="30" fontWeight="800">V</text>
        </g>
      )}
    </svg>
  );
}
