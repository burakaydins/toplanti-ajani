import { z } from "zod";

export const TaskSchema = z.object({
  type: z.enum(["email_draft", "task_create", "document", "research", "calendar_event"]),
  title: z.string(),
  instruction: z.string(),
  sourceQuote: z.string(),
  timestampSec: z.number().nullable(),
  requestedBy: z.string().nullable(),
  params: z.object({ recipients: z.array(z.string()), dueDate: z.string().nullable() }),
});
export type DetectedTask = z.infer<typeof TaskSchema>;

const quoted = { sourceQuote: z.string(), timestampSec: z.number().nullable() };

export const NotesSchema = z.object({
  summary: z.string(),
  topics: z.array(
    z.object({ title: z.string(), description: z.string(), timestampSec: z.number().nullable() }),
  ),
  decisions: z.array(z.object({ text: z.string(), ...quoted })),
  actionItems: z.array(
    z.object({
      who: z.string().nullable(),
      what: z.string(),
      due: z.string().nullable(),
      ...quoted,
    }),
  ),
  openQuestions: z.array(z.string()),
  feedback: z.object({
    agendaDrift: z.array(z.string()),
    unresolved: z.array(z.string()),
    suggestions: z.array(z.string()),
  }),
});
export type Notes = z.infer<typeof NotesSchema>;

export const PartSchema = NotesSchema.extend({ suggestedTasks: z.array(TaskSchema) });
export const TasksSchema = z.object({ tasks: z.array(TaskSchema) });
