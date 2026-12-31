import type { View } from "../store/types";
import type { Profile } from "./profiles";

/** What each space puts in its navigation, in order. The chat is one tool among others, never the first. */
export const SPACE_VIEWS: Record<Profile, readonly View[]> = {
  patient: ["home", "guides", "visit", "chat"],
  student: ["home", "learn", "lab", "chat"],
  clinician: ["home", "applications", "lab", "chat"],
  researcher: ["home", "lab", "models", "applications", "chat"],
};

/** Views that belong to the patient space and stay free. */
export const OPEN_VIEWS: readonly View[] = ["home", "guides", "visit", "account"];
