import { statusText } from "@/config/status";

const FLOW = ["NEW", "REVIEWING", "CONTACTED", "NEGOTIATION", "IN_PROGRESS", "COMPLETED"];

// Buyurtma bosqichlari: o'tilgan, joriy va kutilayotgan
export function Stepper({ status }: { status: string }) {
  if (status === "CANCELLED") return <p className="badge" style={{ alignSelf: "start" }}>Bekor qilingan</p>;
  const at = Math.max(0, FLOW.indexOf(status));
  return (
    <ol className="steps" aria-label="Buyurtma bosqichlari">
      {FLOW.map((s, i) => (
        <li key={s} className={i < at ? "done" : i === at ? "now" : ""} aria-current={i === at ? "step" : undefined}>
          <i>{i < at ? "✓" : i + 1}</i><span>{statusText[s]}</span>
        </li>
      ))}
    </ol>
  );
}
