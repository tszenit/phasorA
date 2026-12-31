/** Who is asking. The profile decides tools, answer structure and safety, not only the tone. */
export const PROFILES = ["patient", "student", "clinician", "researcher"] as const;
export type Profile = (typeof PROFILES)[number];

export const TOOL_NAMES = [
  "search_library", "show_demo", "prepare_visit", "simulate", "compare", "sweep", "get_script", "make_quiz", "report_finding", "search_literature",
  "review_exam", "build_differential", "draft_note", "calculate",
] as const;
export type ToolName = (typeof TOOL_NAMES)[number];

export interface ProfileRules {
  tools: readonly ToolName[];
  /** Conversations may contain health data: kept in memory unless the person asks otherwise */
  sensitive: boolean;
  /** Which symptom screen runs before any model sees the message */
  screen: "full" | "crisis";
}

export const PROFILE_RULES: Record<Profile, ProfileRules> = {
  patient: { tools: ["search_library", "show_demo", "prepare_visit", "review_exam"], sensitive: true, screen: "full" },
  student: { tools: ["search_library", "simulate", "compare", "sweep", "make_quiz", "get_script", "search_literature"], sensitive: false, screen: "crisis" },
  clinician: { tools: ["review_exam", "build_differential", "draft_note", "calculate", "search_library", "search_literature", "simulate", "compare"], sensitive: false, screen: "crisis" },
  researcher: { tools: ["search_library", "search_literature", "simulate", "compare", "sweep", "report_finding", "get_script"], sensitive: false, screen: "crisis" },
};

export const isProfile = (v: unknown): v is Profile => PROFILES.includes(v as Profile);
