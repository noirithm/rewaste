import json
import os

from google import genai
from google.genai import types

CLASSES = ["cardboard", "e-waste", "glass", "medical", "metal", "organic", "paper", "plastic"]
MODEL = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite")

PROMPT = (
    "Detect every distinct waste item in this image. "
    "Return a JSON list. Each entry has 'box_2d' as [ymin, xmin, ymax, xmax] "
    "normalized to 0-1000 and 'label' as exactly one of: " + ", ".join(CLASSES) + ". "
    "Draw a tight box around each single item, not around groups. "
    "Do not box the background, floor, table or hands. Return at most 25 items."
)

_client = None


def _get_client():
    global _client
    if _client is None:
        _client = genai.Client()  # reads GEMINI_API_KEY from the environment
    return _client


def _clean_label(label):
    s = str(label).lower().strip()
    if s.startswith("organic"):
        return "organic"
    if s in ("e waste", "ewaste", "e_waste"):
        return "e-waste"
    return s if s in CLASSES else None


def boxes_to_pixels(items, w, h):
    out = []
    for it in items:
        if not isinstance(it, dict):
            continue
        label = _clean_label(it.get("label", ""))
        box = it.get("box_2d")
        if label is None or not isinstance(box, list) or len(box) != 4:
            continue
        ymin, xmin, ymax, xmax = box
        x1 = max(0, min(w, int(xmin / 1000 * w)))
        x2 = max(0, min(w, int(xmax / 1000 * w)))
        y1 = max(0, min(h, int(ymin / 1000 * h)))
        y2 = max(0, min(h, int(ymax / 1000 * h)))
        if x2 - x1 < 5 or y2 - y1 < 5:
            continue
        out.append({"label": label, "box": [x1, y1, x2, y2]})
    return out


async def gemini_boxes(contents, mime, w, h):
    resp = await _get_client().aio.models.generate_content(
        model=MODEL,
        contents=[types.Part.from_bytes(data=contents, mime_type=mime or "image/jpeg"), PROMPT],
        config=types.GenerateContentConfig(response_mime_type="application/json"),
    )
    text = (resp.text or "").strip()
    if text.startswith("```"):
        text = text.strip("`")
        if text.lower().startswith("json"):
            text = text[4:]
    items = json.loads(text)
    if isinstance(items, dict):
        items = items.get("items") or items.get("detections") or []
    return boxes_to_pixels(items, w, h)
