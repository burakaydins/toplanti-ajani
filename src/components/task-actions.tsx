"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Draft } from "@/lib/tasks/types";

export function TaskActions({
  id,
  type,
  title: taskTitle,
  instruction,
  draft,
}: {
  id: string;
  type: string;
  title: string;
  instruction: string;
  draft: Draft | null;
}) {
  const router = useRouter();
  const email = type === "email_draft";
  const research = type === "research";
  const todo = type === "task_create";
  const saved = draft?.kind === "todo" ? draft : null;
  const [todoTitle, setTodoTitle] = useState(saved?.title ?? taskTitle);
  const [notes, setNotes] = useState(saved?.notes ?? instruction);
  const [due, setDue] = useState(saved?.due ?? "");
  const calendar = type === "calendar_event";
  const [event, setEvent] = useState(
    draft?.kind === "event"
      ? draft
      : {
          kind: "event" as const,
          title: taskTitle,
          start: "",
          durationMin: 60,
          location: "",
          description: instruction,
        },
  );
  const edit = (values: Partial<typeof event>) => setEvent((old) => ({ ...old, ...values }));
  const [question, setQuestion] = useState(
    draft?.kind === "research" ? draft.question : instruction.slice(0, 500),
  );
  const [to, setTo] = useState(draft?.kind === "email" ? draft.to.join(", ") : "");
  const [title, setTitle] = useState(
    draft?.kind === "email" ? draft.subject : draft?.kind === "document" ? draft.title : "",
  );
  const [text, setText] = useState(
    draft?.kind === "email" ? draft.body : draft?.kind === "document" ? draft.markdown : "",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send(action: "approve" | "reject") {
    setBusy(true);
    setError("");
    const next = calendar
      ? event
      : todo
        ? { kind: "todo", title: todoTitle, notes, due: due || null }
        : research
          ? { kind: "research", question }
          : email
            ? {
                kind: "email",
                to: to.split(/[,;\s]+/).filter(Boolean),
                subject: title,
                body: text,
              }
            : { kind: "document", title, markdown: text };
    const response = await fetch(`/api/tasks/${id}/${action}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(action === "approve" ? { draft: next } : {}),
    }).catch(() => null);
    if (!response?.ok) {
      const body = await response?.json().catch(() => null);
      setError(body?.error ?? "İstek başarısız.");
    }
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="space-y-2">
      {calendar ? (
        <>
          <div className="space-y-1">
            <Label htmlFor={`event-title-${id}`}>Başlık</Label>
            <Input
              id={`event-title-${id}`}
              value={event.title}
              onChange={(e) => edit({ title: e.target.value })}
            />
          </div>
          <div className="flex flex-wrap gap-3">
            <div className="space-y-1">
              <Label htmlFor={`start-${id}`}>Başlangıç (Türkiye saati)</Label>
              <Input
                id={`start-${id}`}
                type="datetime-local"
                value={event.start}
                onChange={(e) => edit({ start: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`duration-${id}`}>Süre (dakika)</Label>
              <Input
                id={`duration-${id}`}
                type="number"
                min={5}
                max={1440}
                value={event.durationMin || ""}
                onChange={(e) => edit({ durationMin: Number(e.target.value) })}
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor={`location-${id}`}>Yer ya da bağlantı (isteğe bağlı)</Label>
            <Input
              id={`location-${id}`}
              value={event.location}
              onChange={(e) => edit({ location: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`description-${id}`}>Açıklama</Label>
            <Textarea
              id={`description-${id}`}
              rows={3}
              value={event.description}
              onChange={(e) => edit({ description: e.target.value })}
            />
          </div>
        </>
      ) : todo ? (
        <>
          <div className="space-y-1">
            <Label htmlFor={`todo-title-${id}`}>Başlık</Label>
            <Input
              id={`todo-title-${id}`}
              value={todoTitle}
              onChange={(e) => setTodoTitle(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`todo-notes-${id}`}>Açıklama</Label>
            <Textarea
              id={`todo-notes-${id}`}
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`due-${id}`}>Son tarih (isteğe bağlı)</Label>
            <Input
              id={`due-${id}`}
              type="date"
              value={due}
              onChange={(e) => setDue(e.target.value)}
            />
          </div>
        </>
      ) : research ? (
        <div className="space-y-1">
          <Label htmlFor={`question-${id}`}>Aranacak soru</Label>
          <Textarea
            id={`question-${id}`}
            rows={3}
            maxLength={500}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
          <p className="text-muted-foreground text-sm">
            Google&apos;a yalnızca bu soru gönderilir.
          </p>
        </div>
      ) : (
        <>
          {email && (
            <div className="space-y-1">
              <Label htmlFor={`to-${id}`}>Alıcılar (virgülle ayır)</Label>
              <Input id={`to-${id}`} value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
          )}
          <div className="space-y-1">
            <Label htmlFor={`title-${id}`}>{email ? "Konu" : "Başlık"}</Label>
            <Input id={`title-${id}`} value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`text-${id}`}>{email ? "Metin" : "İçerik (Markdown)"}</Label>
            <Textarea
              id={`text-${id}`}
              rows={8}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </div>
        </>
      )}
      <div className="flex gap-2">
        <Button disabled={busy} onClick={() => send("approve")}>
          {email
            ? "Onayla ve gönder"
            : research
              ? "Onayla ve araştır"
              : todo
                ? "Onayla ve listeye ekle"
                : calendar
                  ? "Onayla ve dosyayı hazırla"
                  : "Onayla"}
        </Button>
        <Button variant="outline" disabled={busy} onClick={() => send("reject")}>
          Reddet
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-destructive whitespace-pre-line">
          {error}
        </p>
      )}
    </div>
  );
}
