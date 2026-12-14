"use client";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ShareNotes({ id, text, canSend }: { id: string; text: string; canSend: boolean }) {
  const [message, setMessage] = useState("");
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    const response = await fetch(`/api/meetings/${id}/send`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ to: to.split(/[,;\s]+/).filter(Boolean) }),
    }).catch(() => null);
    const body = response?.ok ? null : await response?.json().catch(() => null);
    setMessage(response?.ok ? "Notlar gönderildi." : (body?.error ?? "İstek başarısız."));
    if (response?.ok) setTo("");
    setBusy(false);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setMessage("Notlar kopyalandı.");
    } catch {
      setMessage("Kopyalanamadı. Notları indirip dosyadan alabilirsin.");
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <a className={buttonVariants({ variant: "outline" })} href={`/api/meetings/${id}/download`}>
          Notları indir
        </a>
        <Button variant="outline" onClick={copy}>
          Kopyala
        </Button>
      </div>
      {canSend && (
        <form onSubmit={send} className="flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1 space-y-1">
            <Label htmlFor="share-to">E-postayla gönder (alıcılar, virgülle ayır)</Label>
            <Input id="share-to" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <Button type="submit" variant="outline" disabled={busy || !to.trim()}>
            {busy ? "Gönderiliyor…" : "Gönder"}
          </Button>
        </form>
      )}
      {/* Sonuç, basılan düğmenin hemen altında görünsün. */}
      <p role="status" className="text-sm font-medium empty:hidden">
        {message}
      </p>
      <p className="text-muted-foreground text-sm">
        Transkript, alıntılar, geri bildirim ve görevler dahil edilmez.
      </p>
    </div>
  );
}
