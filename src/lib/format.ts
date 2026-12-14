// Sunucu UTC çalışır; tarihler Türkiye saatine göre yazılır.
export const shortDate = (date: Date) =>
  date.toLocaleDateString("tr-TR", { day: "numeric", month: "long", timeZone: "Europe/Istanbul" });
