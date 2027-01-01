import type { View } from "../store/types";
import type { Profile } from "./profiles";

/** What each space lists in its menu, in order. The app opens on the chat, and the rest can be opened from it. */
export const SPACE_VIEWS: Record<Profile, readonly View[]> = {
  patient: ["chat", "exams", "visit", "guides", "skills", "memory"],
  student: ["chat", "learn", "lab", "skills", "memory"],
  clinician: ["chat", "assistant", "exams", "lab", "applications", "skills", "memory"],
  researcher: ["chat", "experiments", "lab", "models", "applications", "skills", "memory"],
};

/** Free for anyone, without an account. Anyone may look at the chat; outside the patient space, writing in it needs a plan. */
const OPEN_VIEWS: readonly View[] = ["chat", "guides", "visit", "account", "skills", "memory"];
export const isOpen = (view: View, space: Profile): boolean => OPEN_VIEWS.includes(view) || (view === "exams" && space === "patient");
