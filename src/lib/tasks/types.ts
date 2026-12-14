import { z } from "zod";
import type { agentTasks, meetings, TaskType } from "@/db/schema";

export const DraftSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("email"),
    to: z.array(z.email("Geçersiz e-posta adresi")).min(1, "En az bir alıcı gerekli"),
    subject: z.string().trim().min(1, "Konu boş"),
    body: z.string().trim().min(1, "Metin boş"),
  }),
  z.object({
    kind: z.literal("document"),
    title: z.string().trim().min(1, "Başlık boş"),
    markdown: z.string().trim().min(1, "İçerik boş"),
  }),
  z.object({
    kind: z.literal("todo"),
    title: z.string().trim().min(1, "Başlık boş"),
    notes: z.string().trim(),
    due: z.iso.date("Geçersiz tarih").nullable(),
  }),
  z.object({
    kind: z.literal("event"),
    title: z.string().trim().min(1, "Başlık boş"),
    start: z.iso.datetime({ local: true, error: "Başlangıç tarihi ve saati gerekli" }),
    durationMin: z
      .number({ error: "Süre gerekli" })
      .int("Süre tam sayı olmalı")
      .min(5, "Süre en az 5 dakika")
      .max(1440, "Süre en çok 24 saat"),
    location: z.string().trim(),
    description: z.string().trim(),
  }),
  z.object({
    kind: z.literal("research"),
    question: z.string().trim().min(1, "Soru boş").max(500, "Soru en çok 500 karakter olabilir"),
  }),
]);
export type Draft = z.infer<typeof DraftSchema>;

export type ResearchResult = {
  kind: "research";
  text: string;
  sources: { title: string; url: string }[];
  suggestionsHtml: string;
};
export type Result =
  | { kind: "email"; messageId: string; sentAt: string }
  | { kind: "document"; filename: string }
  | { kind: "todo"; completedAt: string | null }
  | { kind: "event"; filename: string }
  | ResearchResult;

export type Task = typeof agentTasks.$inferSelect;
export type Meeting = typeof meetings.$inferSelect;

export interface TaskExecutor {
  type: TaskType;
  draftKind: Draft["kind"];
  prepare(task: Task, meeting: Meeting): Promise<Draft>;
  execute(task: Task, draft: Draft): Promise<Result>;
}
