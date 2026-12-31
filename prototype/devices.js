/* Sizes in CSS pixels. `top` and `bottom` are the system bars around the app. */
const DEVICES = [
  { id: "iphone", name: "iPhone", platform: "ios", w: 402, h: 874, top: 59, bottom: 24, kind: "phone" },
  { id: "android", name: "Teléfono Android", platform: "android", w: 412, h: 915, top: 38, bottom: 44, kind: "phone" },
  { id: "ipad", name: "iPad", platform: "ipados", w: 1210, h: 834, top: 30, bottom: 18, kind: "tablet" },
  { id: "tablet", name: "Tablet Android", platform: "android", w: 1280, h: 800, top: 30, bottom: 44, kind: "tablet" },
  { id: "web", name: "Web", platform: "web", w: 1440, h: 900, top: 84, bottom: 0, kind: "browser" },
  { id: "windows", name: "App en Windows", platform: "windows", w: 1366, h: 820, top: 36, bottom: 0, kind: "window" },
];
const SPACES = [
  { id: "entry", name: "Entrada", q: "step=welcome" },
  { id: "patient", name: "Paciente", q: "space=patient" },
  { id: "student", name: "Estudiante", q: "space=student" },
  { id: "clinician", name: "Clínico", q: "space=clinician" },
  { id: "researcher", name: "Investigador", q: "space=researcher" },
];
