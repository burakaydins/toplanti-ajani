"use client";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";

export function ShareNotes({ id, text }: { id: string; text: string }) {
  const [message, setMessage] = useState("");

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
        <p role="status" className="text-muted-foreground text-sm">
          {message}
        </p>
      </div>
      <p className="text-muted-foreground text-sm">
        Transkript, alıntılar, geri bildirim ve görevler dahil edilmez.
      </p>
    </div>
  );
}
