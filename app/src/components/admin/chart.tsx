// Silliq chiziqli grafik: faqat bazadagi haqiqiy sonlar.
type Point = { x: number; y: number };
export function smooth(points: Point[]) {
  return points.map((p, i) => {
    if (!i) return `M${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    const prev = points[i - 1];
    const mid = ((prev.x + p.x) / 2).toFixed(1);
    return `C${mid} ${prev.y.toFixed(1)} ${mid} ${p.y.toFixed(1)} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
  }).join(" ");
}

export function Spark({ values, color }: { values: number[]; color: string }) {
  if (!values.some(Boolean)) return <svg viewBox="0 0 100 24" className="spark-line" aria-hidden="true"><path d="M0 22H100" stroke={color} strokeWidth="1.5" opacity=".4" /></svg>;
  const max = Math.max(...values);
  const points = values.map((v, i) => ({ x: (i * 100) / Math.max(values.length - 1, 1), y: 22 - (v / max) * 19 }));
  return <svg viewBox="0 0 100 24" preserveAspectRatio="none" className="spark-line" aria-hidden="true"><path d={smooth(points)} fill="none" stroke={color} strokeWidth="1.6" vectorEffect="non-scaling-stroke" /></svg>;
}

export function AreaChart({ data }: { data: { day: string; views: number }[] }) {
  const total = data.reduce((sum, d) => sum + d.views, 0);
  if (!total) return <p className="empty">Bu davrda tashrif qayd etilmagan.</p>;
  const max = Math.max(...data.map((d) => d.views));
  const points = data.map((d, i) => ({ x: data.length === 1 ? 400 : 10 + (i * 780) / (data.length - 1), y: 200 - (d.views / max) * 175 }));
  const line = smooth(points);
  const short = (day: string) => day.slice(5, 10).split("-").reverse().join(".");
  const labels = data.length <= 7
    ? data.map((d) => ["Yak", "Dush", "Sesh", "Chor", "Pay", "Jum", "Shan"][new Date(`${d.day}T12:00:00Z`).getUTCDay()] ?? short(d.day))
    : [0, Math.floor((data.length - 1) / 2), data.length - 1].map((i) => short(data[i].day));
  return (
    <figure>
      <figcaption className="muted small">Jami: {total} · eng ko‘p: {max} / kun</figcaption>
      <svg viewBox="0 0 800 210" style={{ width: "100%", height: "auto" }} role="img" aria-label={`Tashriflar grafigi, jami ${total}`}>
        <defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8a5cff" stopOpacity=".55" /><stop offset="1" stopColor="#8a5cff" stopOpacity="0" /></linearGradient></defs>
        {[25, 83, 141, 200].map((g) => <line key={g} x1="0" x2="800" y1={g} y2={g} stroke="currentColor" opacity=".1" />)}
        <path d={`${line} L${points[points.length - 1].x} 200 L${points[0].x} 200 Z`} fill="url(#area)" />
        <path d={line} fill="none" stroke="#b08cff" strokeWidth="3.500" style={{ filter: "drop-shadow(0 0 8px #b08cff)" }} />
        {data.length <= 31 && data.map((d, i) => <circle key={d.day} cx={points[i].x} cy={points[i].y} r="4.5" fill="#fff"><title>{`${short(d.day)}: ${d.views}`}</title></circle>)}
      </svg>
      <div className="row between small muted">{labels.map((l, i) => <span key={i}>{l}</span>)}</div>
    </figure>
  );
}
