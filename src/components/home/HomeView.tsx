import { lazy } from "react";
import { useChat } from "../../store/chat";

const HOMES = {
  patient: lazy(() => import("./PatientHome")),
  student: lazy(() => import("./StudentHome")),
  clinician: lazy(() => import("./ClinicianHome")),
  researcher: lazy(() => import("./ResearcherHome")),
};

export function HomeView() {
  const Home = HOMES[useChat((s) => s.profile)];
  return <Home />;
}
