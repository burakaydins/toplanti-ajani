import { z } from "zod";
import { runLLM } from "@/lib/ai/router";
import { DOCUMENT } from "@/lib/prompts/document";
import { taskContext } from "./context";
import type { TaskExecutor } from "./types";

export const documentTask: TaskExecutor = {
  type: "document",
  draftKind: "document",
  async prepare(task, meeting) {
    const { data } = await runLLM({
      kind: "task",
      meetingId: meeting.id,
      system: DOCUMENT,
      schema: z.object({ title: z.string(), markdown: z.string() }),
      messages: [{ role: "user", content: await taskContext(task, meeting) }],
    });
    return { kind: "document", ...data! };
  },
  async execute(_task, draft) {
    if (draft.kind !== "document") throw new Error("Taslak türü uyuşmuyor");
    const name = draft.title.replace(/[^\p{L}\p{N} _-]/gu, "").trim() || "dokuman";
    return { kind: "document", filename: `${name}.md` };
  },
};
