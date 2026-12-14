export const JOB_NAMES = [
  "transcribe",
  "analyze",
  "notify",
  "execute-task",
  "cleanup",
  "backup",
] as const;
export type JobName = (typeof JOB_NAMES)[number];
export type JobData = { meetingId?: string; taskId?: string };
