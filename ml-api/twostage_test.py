import os
from ultralytics import YOLO, YOLOWorld
from PIL import Image, ImageDraw

PHOTO = os.path.expanduser("~/Pictures/waste/test1.jpg")

# stage 1: find every object (no class training needed, you give it words)
finder = YOLOWorld("yolov8s-worldv2.pt")
finder.set_classes([
    "bottle", "can", "cardboard box", "paper", "glass jar",
    "food scraps", "plastic bag", "plastic container", "electronics", "battery",
])

# stage 2: your downloaded model labels each cropped object
sorter = YOLO("best.pt")

img = Image.open(PHOTO).convert("RGB")
out = img.copy()
draw = ImageDraw.Draw(out)

res = finder.predict(PHOTO, conf=0.1, verbose=False)[0]
print("boxes found by stage 1:", len(res.boxes))

for b in res.boxes:
    x1, y1, x2, y2 = [int(v) for v in b.xyxy[0].tolist()]
    found_as = finder.names[int(b.cls[0])]
    crop = img.crop((x1, y1, x2, y2))
    r = sorter.predict(crop, verbose=False)[0]
    if len(r.boxes) == 0:
        label, conf = "unknown", 0.0
    else:
        top = max(r.boxes, key=lambda z: float(z.conf[0]))
        label, conf = sorter.names[int(top.cls[0])], float(top.conf[0])
    print(f"{found_as:18s} -> {label:10s} {conf:.2f}  box={[x1, y1, x2, y2]}")
    draw.rectangle([x1, y1, x2, y2], outline="red", width=5)
    draw.text((x1 + 6, y1 + 6), f"{label} {conf:.2f}", fill="red")

out.save("/tmp/twostage.jpg")
print("saved /tmp/twostage.jpg")
