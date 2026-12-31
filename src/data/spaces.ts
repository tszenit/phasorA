import type { View } from "../store/types";
import type { Profile } from "./profiles";

/** What each space puts in its navigation, in order. The chat is one tool among others, never the first. */
export const SPACE_VIEWS: Record<Profile, readonly View[]> = {
  patient: ["home", "guides", "exams", "visit", "chat"],
  student: ["home", "learn", "lab", "chat"],
  clinician: ["home", "exams", "applications", "lab", "chat"],
  researcher: ["home", "lab", "models", "applications", "chat"],
};

/** Free for anyone, without an account. In the patient space that includes reading exams on the device. */
const OPEN_VIEWS: readonly View[] = ["home", "guides", "visit", "account"];
export const isOpen = (view: View, space: Profile): boolean => OPEN_VIEWS.includes(view) || (view === "exams" && space === "patient");
