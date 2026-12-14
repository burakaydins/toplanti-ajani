"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Input } from "@/components/ui/input";

export function UploadForm() {
  const router = useRouter();
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");

  const [title, setTitle] = useState("");

  /** Dosya seçilir ya da bırakılır bırakılmaz yüklenir; ayrı bir düğme yok. */
  function upload(file: File | undefined) {
    if (!file || progress !== null) return;
    const query = new URLSearchParams({ filename: file.name, title });
    const request = new XMLHttpRequest();
    request.open("POST", `/api/meetings/upload?${query}`);
    request.setRequestHeader("content-type", "application/octet-stream");
    request.upload.onprogress = (e) => setProgress(Math.round((e.loaded / e.total) * 100));
    request.onload = () => {
      setProgress(null);
      if (request.status === 201) {
        router.push(`/meetings/${JSON.parse(request.responseText).id}`);
      } else {
        setError(safeError(request.responseText));
      }
    };
    request.onerror = () => {
      setProgress(null);
      setError("Yükleme kesildi. Tekrar dene.");
    };
    setError("");
    setProgress(0);
    request.send(file);
  }

  return (
    <section className="space-y-2">
      <label
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          upload(e.dataTransfer.files[0]);
        }}
        className="border-primary/50 bg-primary/5 hover:bg-primary/10 focus-within:ring-ring flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-5 py-8 text-center transition-colors focus-within:ring-3"
      >
        <span className="bg-primary text-primary-foreground rounded-full px-6 py-2.5 text-base font-semibold">
          {progress === null ? "Kayıt yükle" : `Yükleniyor %${progress}`}
        </span>
        <span className="text-muted-foreground text-sm">
          Dosyayı buraya bırak ya da tıklayıp seç (mp4, m4a, mp3, wav)
        </span>
        <input
          type="file"
          className="sr-only"
          accept=".mp4,.m4a,.mp3,.wav"
          disabled={progress !== null}
          onChange={(e) => {
            upload(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        {progress !== null && (
          <progress className="accent-primary w-full max-w-xs" value={progress} max={100} />
        )}
      </label>
      <Input
        aria-label="Başlık (isteğe bağlı)"
        placeholder="İstersen yüklemeden önce başlık yaz"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}

function safeError(text: string) {
  try {
    return JSON.parse(text).error ?? "Yükleme başarısız.";
  } catch {
    return "Yükleme başarısız.";
  }
}
