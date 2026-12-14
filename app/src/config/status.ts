export const STATUSES = ["NEW", "REVIEWING", "CONTACTED", "NEGOTIATION", "IN_PROGRESS", "COMPLETED", "CANCELLED"] as const;
export const statusText: Record<string, string> = { NEW: "Yangi", REVIEWING: "Ko‘rib chiqilmoqda", CONTACTED: "Bog‘lanildi", NEGOTIATION: "Kelishilmoqda", IN_PROGRESS: "Jarayonda", COMPLETED: "Bajarildi", CANCELLED: "Bekor qilindi" };
