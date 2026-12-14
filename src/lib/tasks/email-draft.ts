import { z } from "zod";
import { runLLM } from "@/lib/ai/router";
import { sendMail } from "@/lib/mail";
import { EMAIL_DRAFT } from "@/lib/prompts/email-draft";
import { taskContext } from "./context";
import type { TaskExecutor } from "./types";

export const emailDraft: TaskExecutor = {
  type: "email_draft",
  draftKind: "email",
  async prepare(task, meeting) {
    const { data } = await runLLM({
      kind: "task",
      meetingId: meeting.id,
      system: EMAIL_DRAFT,
      schema: z.object({ subject: z.string(), body: z.string() }),
      messages: [{ role: "user", content: await taskContext(task, meeting) }],
    });
    const recipients = (task.params as { recipients?: string[] } | null)?.recipients ?? [];
    return {
      kind: "email",
      to: recipients.filter((r) => z.email().safeParse(r).success),
      subject: data!.subject,
      body: data!.body,
    };
  },
  async execute(_task, draft) {
    if (draft.kind !== "email") throw new Error("Taslak türü uyuşmuyor");
    const { messageId } = await sendMail({
      to: draft.to,
      subject: draft.subject,
      text: draft.body,
    });
    return { kind: "email", messageId, sentAt: new Date().toISOString() };
  },
};
