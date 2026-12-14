import type { TaskExecutor } from "./types";

/** Toplantıdaki görev kaydı. Uygulama içi listeye yazar; dışarıya bir şey gitmez. */
export const todoTask: TaskExecutor = {
  type: "task_create",
  draftKind: "todo",
  async prepare(task) {
    const due = (task.params as { dueDate?: string | null } | null)?.dueDate ?? "";
    return {
      kind: "todo",
      title: task.title,
      notes: task.instruction,
      due: /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : null,
    };
  },
  async execute(_task, draft) {
    if (draft.kind !== "todo") throw new Error("Taslak türü uyuşmuyor");
    return { kind: "todo", completedAt: null };
  },
};
