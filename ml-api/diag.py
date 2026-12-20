import glob, os
from ultralytics import YOLO, YOLOWorld
from PIL import Image, ImageDraw, ImageOps

# each prompt the finder searches for, and which of the 8 classes it means
MAP = {
    "plastic bottle": "plastic", "plastic bag": "plastic", "plastic container": "plastic", "plastic cup": "plastic",
    "glass bottle": "glass", "glass jar": "glass",
    "metal can": "metal", "aluminium can": "metal", "tin can": "metal",
    "cardboard box": "cardboard", "cardboard": "cardboard",
    "paper": "paper", "newspaper": "paper",
    "banana peel": "organic", "food scraps": "organic", "fruit": "organic",
    "battery": "e-waste", "electronic device": "e-waste",
    "syringe": "medical", "face mask": "medical",
}

finder = YOLOWorld("yolov8s-worldv2.pt")
finder.set_classes(list(MAP))
sorter = YOLO("best.pt")
os.makedirs("/tmp/diag", exist_ok=True)

def classify(crop):
    r = sorter.predict(crop, verbose=False)[0]
    if len(r.boxes) == 0:
        return None, 0.0
    top = max(r.boxes, key=lambda z: float(z.conf[0]))
    name = sorter.names[int(top.cls[0])]
    return ("organic" if name.startswith("organic") else name), float(top.conf[0])

paths = []
for pat in ("*.jpg", "*.jpeg", "*.png"):
    paths += glob.glob(os.path.expanduser("~/Pictures/waste/" + pat))

agree = total = 0
for path in sorted(paths):
    img = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    w, h = img.size
    out = img.copy()
    d = ImageDraw.Draw(out)
    res = finder.predict(img, conf=0.1, agnostic_nms=True, verbose=False)[0]
    print("==", os.path.basename(path), "-", len(res.boxes), "boxes")
    for b in res.boxes:
        x1, y1, x2, y2 = [int(v) for v in b.xyxy[0].tolist()]
        x1, y1, x2, y2 = max(0, x1), max(0, y1), min(w, x2), min(h, y2)
        if x2 - x1 < 8 or y2 - y1 < 8:
            continue
        word = finder.names[int(b.cls[0])]
        mapped = MAP[word]
        clf, cconf = classify(img.crop((x1, y1, x2, y2)))
        same = clf == mapped
        total += 1
        agree += same
        print(f"  finder: {word:18s} {float(b.conf[0]):.2f} -> {mapped:10s} | classifier: {str(clf):10s} {cconf:.2f} | {'agree' if same else 'DIFF'}")
        d.rectangle([x1, y1, x2, y2], outline="red" if not same else "green", width=5)
        d.text((x1 + 6, y1 + 6), f"{word} / {clf}", fill="red" if not same else "green")
    out.save("/tmp/diag/" + os.path.basename(path))

print(f"\nboth stages agree on {agree} of {total} boxes. Annotated images are in /tmp/diag/")
