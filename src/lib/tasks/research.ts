import { runSearch } from "@/lib/ai/router";
import { RESEARCH } from "@/lib/prompts/research";
import type { TaskExecutor } from "./types";

export const researchTask: TaskExecutor = {
  type: "research",
  draftKind: "research",
  // Arama ancak onaydan sonra yapılır; taslak yalnızca düzenlenebilir sorudur.
  async prepare(task) {
    return { kind: "research", question: task.instruction.slice(0, 500) };
  },
  async execute(task, draft) {
    if (draft.kind !== "research") throw new Error("Taslak türü uyuşmuyor");
    const reply = await runSearch({
      meetingId: task.meetingId,
      system: RESEARCH,
      question: draft.question,
    });
    if (!reply.text.trim()) throw new Error("Arama sonuç döndürmedi. Soruyu değiştirip dene.");
    return {
      kind: "research",
      text: reply.text,
      sources: reply.sources,
      suggestionsHtml: reply.suggestionsHtml,
    };
  },
};
