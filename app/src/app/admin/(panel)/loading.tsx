export default function Loading() {
  return (
    <div className="skeleton-page" role="status" aria-label="Yuklanmoqda">
      <div className="sk sk-title" />
      <div className="sk-grid"><div className="sk sk-card" /><div className="sk sk-card" /><div className="sk sk-card" /></div>
      <div className="sk sk-card" style={{ height: 220 }} />
    </div>
  );
}
