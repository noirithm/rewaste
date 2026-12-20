export const CLASSES = ["cardboard", "e-waste", "glass", "medical", "metal", "organic", "paper", "plastic"] as const;

const RULES: Record<string, { action: string; tip: string }> = {
  cardboard: { action: "recycle", tip: "Flatten dry cardboard boxes. If greasy or food-stained, divert to compost!" },
  "e-waste": { action: "special_disposal", tip: "Do not throw in regular bins. Drop off at a local e-waste recycling center." },
  glass: { action: "reuse", tip: "Clean glass containers can be reused for storage or community recycling." },
  medical: { action: "hazard_disposal", tip: "Strictly hazardous. Dispose of in designated medical safety bins only." },
  metal: { action: "recycle", tip: "Rinse out cans and metal containers before tossing them in." },
  organic: { action: "compost", tip: "Ideal for composting to enrich soil and reduce landfill emissions." },
  paper: { action: "recycle", tip: "Ensure paper is clean and dry before recycling." },
  plastic: { action: "recycle", tip: "Rinse out containers and check local municipal guidelines." },
};

export function advice(label: string) {
  return RULES[label] ?? { action: "recycle", tip: "Check local municipal waste guidelines." };
}

export function cleanLabel(raw: unknown): string | null {
  const s = String(raw ?? "").toLowerCase().trim();
  if (s.startsWith("organic")) return "organic";
  if (["e waste", "ewaste", "e_waste", "e-waste"].includes(s)) return "e-waste";
  return (CLASSES as readonly string[]).includes(s) ? s : null;
}

export function parseItems(text: string): unknown[] {
  let t = text.trim();
  if (t.startsWith("```")) {
    t = t.replace(/^```[a-zA-Z]*\n?/, "").replace(/```\s*$/, "");
  }
  const data: unknown = JSON.parse(t);
  if (Array.isArray(data)) return data;
  if (data && typeof data === "object") {
    const o = data as Record<string, unknown>;
    const arr = o.items ?? o.detections;
    if (Array.isArray(arr)) return arr;
  }
  return [];
}

export type Detection = {
  label: string;
  confidence: number | null;
  box: number[];
  action: string;
  tip: string;
  source: string;
};

// Gemini boxes are [ymin, xmin, ymax, xmax] on a 0-1000 scale. We return [x1, y1, x2, y2] on the same scale.
export function toDetections(items: unknown[]): Detection[] {
  const out: Detection[] = [];
  for (const it of items.slice(0, 25)) {
    if (!it || typeof it !== "object") continue;
    const o = it as Record<string, unknown>;
    const label = cleanLabel(o.label);
    const box = o.box_2d;
    if (!label || !Array.isArray(box) || box.length !== 4 || box.some((v) => typeof v !== "number")) continue;
    const [ymin, xmin, ymax, xmax] = box as number[];
    const clamp = (v: number) => Math.max(0, Math.min(1000, Math.round(v)));
    const x1 = clamp(xmin);
    const y1 = clamp(ymin);
    const x2 = clamp(xmax);
    const y2 = clamp(ymax);
    if (x2 - x1 < 5 || y2 - y1 < 5) continue;
    const a = advice(label);
    out.push({ label, confidence: null, box: [x1, y1, x2, y2], action: a.action, tip: a.tip, source: "gemini" });
  }
  return out;
}
