import { norm } from "./match";

export type ActionMeta = { label: string; color: string; fg: string };

const ACTIONS: Record<string, ActionMeta> = {
  reuse: { label: "Reuse", color: "var(--color-reuse)", fg: "var(--color-ink)" },
  recycle: { label: "Recycle", color: "var(--color-recycle)", fg: "#ffffff" },
  compost: { label: "Compost", color: "var(--color-compost)", fg: "#ffffff" },
  special_disposal: { label: "Special disposal", color: "var(--color-special)", fg: "#ffffff" },
  hazard_disposal: { label: "Hazardous", color: "var(--color-hazard)", fg: "#ffffff" },
};

const FALLBACK: ActionMeta = { label: "Check locally", color: "var(--color-ink-soft)", fg: "#ffffff" };

export function actionMeta(action: string): ActionMeta {
  return ACTIONS[action] ?? FALLBACK;
}

export function niceLabel(label: string): string {
  const n = norm(label);
  if (n === "e_waste") return "E-waste";
  const s = n.replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}
