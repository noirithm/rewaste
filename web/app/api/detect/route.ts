import { GoogleGenAI } from "@google/genai";
import { CLASSES, parseItems, toDetections } from "@/lib/waste";

export const maxDuration = 60;

const PROMPT =
  "Detect every distinct waste item in this image. " +
  "Return a JSON list. Each entry has 'box_2d' as [ymin, xmin, ymax, xmax] " +
  "normalized to 0-1000 and 'label' as exactly one of: " +
  CLASSES.join(", ") +
  ". Draw a tight box around each single item, not around groups. " +
  "Do not box the background, floor, table or hands. Return at most 25 items.";

export async function POST(req: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return Response.json({ error: "The server is missing GEMINI_API_KEY." }, { status: 500 });
  }

  let file: File | null = null;
  try {
    const form = await req.formData();
    const f = form.get("file");
    if (f instanceof File) file = f;
  } catch {
    // fall through to the 400 below
  }
  if (!file) return Response.json({ error: "No image received." }, { status: 400 });
  if (file.size > 4 * 1024 * 1024) {
    return Response.json({ error: "That image is too large. Try a smaller photo." }, { status: 413 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const mime = file.type.startsWith("image/") ? file.type : "image/jpeg";

  try {
    const ai = new GoogleGenAI({ apiKey });
    const resp = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite",
      contents: [{ inlineData: { mimeType: mime, data: bytes.toString("base64") } }, { text: PROMPT }],
      config: { responseMimeType: "application/json" },
    });
    const detections = toDetections(parseItems(resp.text ?? "[]"));
    return Response.json({ image_id: file.name, detections });
  } catch (e) {
    console.error("Gemini request failed:", e);
    return Response.json({ error: "The detection service failed. Please try again." }, { status: 502 });
  }
}
