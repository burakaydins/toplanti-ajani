import { RULES } from "./rules";

export const DETECT_TASKS = `GÖREV TESPİTİ. Verilen bölümlerde yapay zeka asistanına ("asistan", "yapay zeka", "AI" ya da botun adı) açıkça verilen görevleri bul.
Asistandan yalnızca söz edilen, iş istenmeyen yerleri sayma.
Türler: email_draft (e-posta), document (rapor, not, teklif), research (araştırma), task_create (görev kaydı), calendar_event (takvim).

${RULES}`;
