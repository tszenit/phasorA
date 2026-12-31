import { bioScripts, mriScripts, neuroScripts, type Script } from "../engines/codegen";
import { wallPressure } from "../engines/biomech/biomechEngine";
import type { Discipline, Params } from "../store/types";

export function scriptsFor(discipline: Discipline, params: Params): Script<Params[Discipline]>[] {
  const list = discipline === "mri" ? mriScripts(params.mri) : discipline === "neuro" ? neuroScripts(params.neuro) : bioScripts(params.bio, wallPressure(params.bio));
  return list as unknown as Script<Params[Discipline]>[];
}
