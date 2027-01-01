import { Assistant } from "./Assistant";
import { Calculators } from "./Calculator";

export function AssistantView() {
  return <div className="mx-auto max-w-[1200px] space-y-10 px-4 py-6 sm:px-8 sm:py-8"><Assistant /><Calculators /></div>;
}
