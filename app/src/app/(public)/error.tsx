"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <div className="section stack"><h1 className="h2">Xatolik yuz berdi</h1><button className="btn" onClick={reset}>Qayta urinish</button></div>;
}
