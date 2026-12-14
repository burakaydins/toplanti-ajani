"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function UploadForm() {
  const router = useRouter();
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("file") as File;
    const query = new URLSearchParams({ filename: file.name, title: String(form.get("title")) });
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
    <form onSubmit={submit} className="space-y-3 rounded-lg border p-4">
      <h2 className="font-semibold">Kayıt yükle</h2>
      <div className="space-y-1">
        <Label htmlFor="file">Zoom kaydı (mp4, m4a, mp3, wav)</Label>
        <Input id="file" name="file" type="file" required accept=".mp4,.m4a,.mp3,.wav" />
      </div>
      <div className="space-y-1">
        <Label htmlFor="title">Başlık (isteğe bağlı)</Label>
        <Input id="title" name="title" />
      </div>
      <Button type="submit" disabled={progress !== null}>
        {progress === null ? "Yükle" : `Yükleniyor %${progress}`}
      </Button>
      {progress !== null && <progress className="block w-full" value={progress} max={100} />}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}

function safeError(text: string) {
  try {
    return JSON.parse(text).error ?? "Yükleme başarısız.";
  } catch {
    return "Yükleme başarısız.";
  }
}
