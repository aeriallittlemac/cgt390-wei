// Shared by the Report button (client) and the report action (server).
export const REPORT_REASONS = {
  illegal: "Illegal content",
  sexual: "Sexual / NSFW",
  gore: "Gore / shock",
  harassment: "Harassment or hate",
  spam: "Spam",
  spoiler: "Unmarked spoiler",
  other: "Other",
} as const;
export type ReportReason = keyof typeof REPORT_REASONS;
