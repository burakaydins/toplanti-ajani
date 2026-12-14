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
  | ResearchResult;

export type Task = typeof agentTasks.$inferSelect;
export type Meeting = typeof meetings.$inferSelect;

export interface TaskExecutor {
  type: TaskType;
  draftKind: Draft["kind"];
  prepare(task: Task, meeting: Meeting): Promise<Draft>;
  execute(task: Task, draft: Draft): Promise<Result>;
}
