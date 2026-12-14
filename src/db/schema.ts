import { integer, jsonb, numeric, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export type Segment = { speaker: string | null; start: number; end: number; text: string };
export type MeetingStatus =
  | "scheduled"
  | "joining"
  | "in_call"
  | "transcribing"
  | "analyzing"
  | "done"
  | "failed"
  | "waiting_quota";
export type TaskStatus =
  "pending_approval" | "approved" | "running" | "done" | "rejected" | "failed";
export type TaskType = "email_draft" | "task_create" | "document" | "research" | "calendar_event";

const id = () => uuid("id").primaryKey().defaultRandom();
const time = (name: string) => timestamp(name, { withTimezone: true });
const meetingRef = () =>
  uuid("meeting_id")
    .notNull()
    .references(() => meetings.id, { onDelete: "cascade" });

export const users = pgTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  fullName: text("full_name"),
  role: text("role").$type<"admin" | "member">().notNull().default("member"),
  passwordHash: text("password_hash").notNull(),
});

export const meetings = pgTable("meetings", {
  id: id(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  source: text("source").$type<"bot" | "upload">().notNull(),
  zoomUrl: text("zoom_url"),
  title: text("title").notNull(),
  attendeeBotId: text("attendee_bot_id").unique(),
  audioPath: text("audio_path"),
  status: text("status").$type<MeetingStatus>().notNull(),
  error: text("error"),
  waitingUntil: time("waiting_until"),
  startedAt: time("started_at"),
  endedAt: time("ended_at"),
  createdAt: time("created_at").notNull().defaultNow(),
});

export const transcripts = pgTable("transcripts", {
  id: id(),
  meetingId: meetingRef().unique(),
  segments: jsonb("segments").$type<Segment[]>().notNull(),
  language: text("language").notNull().default("tr"),
  provider: text("provider").notNull(),
});

export const meetingNotes = pgTable("meeting_notes", {
  id: id(),
  meetingId: meetingRef().unique(),
  summary: text("summary").notNull(),
  topics: jsonb("topics"),
  decisions: jsonb("decisions"),
  actionItems: jsonb("action_items"),
  openQuestions: jsonb("open_questions"),
  feedback: jsonb("feedback"),
  speakerStats: jsonb("speaker_stats"),
});

export const agentTasks = pgTable("agent_tasks", {
  id: id(),
  meetingId: meetingRef(),
  type: text("type").$type<TaskType>().notNull(),
  title: text("title").notNull(),
  instruction: text("instruction").notNull(),
  sourceQuote: text("source_quote"),
  timestampSec: integer("timestamp_sec"),
  requestedBy: text("requested_by"),
  confidence: text("confidence").$type<"explicit" | "inferred">().notNull().default("inferred"),
  params: jsonb("params"),
  draft: jsonb("draft"),
  status: text("status").$type<TaskStatus>().notNull().default("pending_approval"),
  result: jsonb("result"),
  error: text("error"),
  createdAt: time("created_at").notNull().defaultNow(),
  updatedAt: time("updated_at").notNull().defaultNow(),
});

export const llmUsage = pgTable("llm_usage", {
  id: id(),
  meetingId: uuid("meeting_id").references(() => meetings.id, { onDelete: "set null" }),
  provider: text("provider").notNull(),
  model: text("model").notNull(),
  kind: text("kind").$type<"transcription" | "analysis" | "task">().notNull(),
  inputTokens: integer("input_tokens").notNull().default(0),
  outputTokens: integer("output_tokens").notNull().default(0),
  audioSeconds: integer("audio_seconds").notNull().default(0),
  searches: integer("searches").notNull().default(0),
  costUsd: numeric("cost_usd", { precision: 10, scale: 6, mode: "number" }).notNull().default(0),
  createdAt: time("created_at").notNull().defaultNow(),
});

/** Klasörden alınan kayıtlar; toplantı silinse de aynı dosya yeniden alınmaz. */
export const importedFiles = pgTable("imported_files", {
  path: text("path").primaryKey(),
  createdAt: time("created_at").notNull().defaultNow(),
});

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
});
