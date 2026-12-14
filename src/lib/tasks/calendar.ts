import { z } from "zod";
import { runLLM } from "@/lib/ai/router";
import { CALENDAR } from "@/lib/prompts/calendar";
import { taskContext } from "./context";
import type { Draft, TaskExecutor } from "./types";

type Event = Extract<Draft, { kind: "event" }>;

const stamp = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, "");
const escape = (text: string) => text.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");

/** RFC 5545: satır en çok 75 bayt; devamı boşlukla başlar. */
function fold(line: string) {
  const parts = [""];
  for (const char of line) {
    const last = parts.length - 1;
    if (Buffer.byteLength(parts[last] + char) > (last ? 74 : 75)) parts.push(char);
    else parts[last] += char;
  }
  return parts.join("\r\n ");
}

export function calendarFile(id: string, event: Event, createdAt: Date): string {
  // Türkiye yıl boyu UTC+3.
  const start = new Date(`${event.start}:00+03:00`);
  const end = new Date(start.getTime() + event.durationMin * 60_000);
  return (
    [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//toplanti-ajani//TR",
      "BEGIN:VEVENT",
      `UID:${id}@toplanti-ajani`,
      `DTSTAMP:${stamp(createdAt)}`,
      `DTSTART:${stamp(start)}`,
      `DTEND:${stamp(end)}`,
      `SUMMARY:${escape(event.title)}`,
      event.location && `LOCATION:${escape(event.location)}`,
      event.description && `DESCRIPTION:${escape(event.description)}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ]
      .filter(Boolean)
      .map((line) => fold(line as string))
      .join("\r\n") + "\r\n"
  );
}

export const calendarTask: TaskExecutor = {
  type: "calendar_event",
  draftKind: "event",
  async prepare(task, meeting) {
    const day = meeting.createdAt.toLocaleDateString("tr-TR", {
      dateStyle: "full",
      timeZone: "Europe/Istanbul",
    });
    const { data } = await runLLM({
      kind: "task",
      meetingId: meeting.id,
      system: CALENDAR,
      schema: z.object({
        title: z.string(),
        start: z.string().nullable(),
        durationMin: z.number().nullable(),
        description: z.string(),
      }),
      messages: [
        { role: "user", content: `toplantiTarihi: ${day}\n${await taskContext(task, meeting)}` },
      ],
    });
    return {
      kind: "event",
      title: data!.title,
      start: data!.start ?? "",
      durationMin: data!.durationMin ?? 60,
      location: "",
      description: data!.description,
    };
  },
  async execute(_task, draft) {
    if (draft.kind !== "event") throw new Error("Taslak türü uyuşmuyor");
    const name = draft.title.replace(/[^\p{L}\p{N} _-]/gu, "").trim() || "etkinlik";
    return { kind: "event", filename: `${name}.ics` };
  },
};
