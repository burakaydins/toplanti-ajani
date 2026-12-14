"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";

const REASONS = {
  budget: "bütçe doldu",
  no_price: "Gemini fiyatları .env'de eksik",
  no_credit: "Gemini kredisi kullanılamıyor",
};

export function TestConnection() {
  const [message, setMessage] = useState("");
  async function run() {
    setMessage("Deneniyor…");
    const response = await fetch("/api/settings/test-connection", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    }).catch(() => null);
    const body = await response?.json().catch(() => null);
    if (!response?.ok) return setMessage(`Başarısız: ${body?.error ?? "sunucuya ulaşılamadı"}`);
    const reason = body.fallbackReason as keyof typeof REASONS | null;
    setMessage(
      `Bağlantı tamam: ${body.provider} (${body.model})${reason ? `, yedek mod: ${REASONS[reason]}` : ""}`,
    );
  }
  return (
    <div className="space-y-2">
      <Button type="button" variant="outline" onClick={run}>
        Bağlantıyı test et
      </Button>
      <p role="status">{message}</p>
    </div>
  );
}
