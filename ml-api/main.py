# from fastapi import FastAPI, UploadFile
# from fastapi.middleware.cors import CORSMiddleware

# app = FastAPI()
# app.add_middleware(CORSMiddleware, allow_origins=["*"],
#                    allow_methods=["*"], allow_headers=["*"])

# @app.post("/detect")
# async def detect(file: UploadFile):
#     return {"image_id": "mock", "detections": [
#         {"label": "plastic_bottle", "confidence": 0.9,
#          "box": [50, 60, 200, 300], "action": "reuse",
#          "tip": "Reuse as a planter"}]}


from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from ultralytics import YOLO, YOLOWorld
from PIL import Image, ImageOps
import io
import threading
import urllib.request
import cv2
import os
import numpy as np


app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
# YOLOv8 model 
# --- two-stage detection ---
# Stage 1 (finder): an open-vocabulary detector finds every object from word prompts.
# Stage 2 (sorter): the waste classifier labels each cropped object.
WEIGHTS_URL = "https://huggingface.co/HrutikAdsare/waste-detection-yolov8/resolve/main/best.pt?download=true"


def ensure_weights(path="best.pt"):
    if not os.path.exists(path):
        print("best.pt not found, downloading it from Hugging Face...")
        urllib.request.urlretrieve(WEIGHTS_URL, path)


ensure_weights()
sorter = YOLO("best.pt")

# every prompt the finder searches for, and which of the 8 classes it means
PROMPT_CLASS = {
    "plastic bottle": "plastic", "plastic bag": "plastic", "plastic container": "plastic", "plastic cup": "plastic",
    "glass bottle": "glass", "glass jar": "glass",
    "metal can": "metal", "aluminium can": "metal", "tin can": "metal",
    "cardboard box": "cardboard", "cardboard": "cardboard",
    "paper": "paper", "newspaper": "paper", "crumpled newspaper": "paper", "crumpled paper": "paper",
    "banana peel": "organic", "food scraps": "organic", "fruit": "organic",
    "battery": "e-waste", "electronic device": "e-waste",
    "syringe": "medical", "face mask": "medical",
}
# "finder": label = what the prompt means. "classifier": label = the downloaded classifier on each crop.
LABEL_SOURCE = os.environ.get("LABEL_SOURCE", "finder")
FINDER_CONF = float(os.environ.get("FINDER_CONF", "0.1"))
MAX_ITEMS = 20
finder = YOLOWorld(os.environ.get("FINDER_WEIGHTS", "yolov8s-worldv2.pt"))
finder.set_classes(list(PROMPT_CLASS))
model_lock = threading.Lock()

# Contamination-aware mapping function for 8 classes
def get_waste_advice(label: str):
    label_clean = label.lower().strip()
    if label_clean.startswith("organic"):
        label_clean = "organic"
    
    rules = {
        "cardboard": {
            "action": "recycle",
            "tip": "Flatten dry cardboard boxes. If greasy or food-stained, divert to compost!"
        },
        "e-waste": {
            "action": "special_disposal",
            "tip": "Do not throw in regular bins. Drop off at a local e-waste recycling center."
        },
        "glass": {
            "action": "reuse",
            "tip": "Clean glass containers can be reused for storage or community recycling."
        },
        "medical": {
            "action": "hazard_disposal",
            "tip": "Strictly hazardous—dispose of in designated medical safety bins only."
        },
        "metal": {
            "action": "recycle",
            "tip": "Rinse out cans and metal containers before tossing them in."
        },
        "organic": {
            "action": "compost",
            "tip": "Ideal for composting to enrich soil and reduce landfill emissions."
        },
        "paper": {
            "action": "recycle",
            "tip": "Ensure paper is clean and dry before recycling."
        },
        "plastic": {
            "action": "recycle",
            "tip": "Rinse out containers and check local municipal guidelines."
        }
    }
    
    return rules.get(label_clean, {
        "action": "recycle",
        "tip": "Check local municipal waste guidelines."
    })

def _label_crop(img):
    r = sorter.predict(img, verbose=False)[0]
    if len(r.boxes) == 0:
        return None
    top = max(r.boxes, key=lambda z: float(z.conf[0]))
    return sorter.names[int(top.cls[0])], float(top.conf[0])


def _item(label, conf, box, source):
    advice = get_waste_advice(label)
    return {
        "label": label,
        "confidence": round(conf, 2),
        "box": box,
        "action": advice["action"],
        "tip": advice["tip"],
        "source": source,
    }


def analyze(img):
    w, h = img.size
    detections = []
    with model_lock:
        found = finder.predict(img, conf=FINDER_CONF, agnostic_nms=True, verbose=False)[0]
        boxes = sorted(found.boxes, key=lambda b: float(b.conf[0]), reverse=True)[:MAX_ITEMS]
        for b in boxes:
            x1, y1, x2, y2 = [int(v) for v in b.xyxy[0].tolist()]
            x1, y1, x2, y2 = max(0, x1), max(0, y1), min(w, x2), min(h, y2)
            if x2 - x1 < 8 or y2 - y1 < 8:
                continue
            if LABEL_SOURCE == "classifier":
                labelled = _label_crop(img.crop((x1, y1, x2, y2)))
                if labelled is None:
                    continue
                label, conf = labelled
            else:
                label, conf = PROMPT_CLASS[finder.names[int(b.cls[0])]], float(b.conf[0])
            detections.append(_item(label, conf, [x1, y1, x2, y2], "two-stage"))
        if not detections:
            # stage 1 found nothing usable: fall back to one label for the whole photo
            labelled = _label_crop(img)
            if labelled is not None:
                detections.append(_item(labelled[0], labelled[1], [0, 0, w, h], "whole-image"))
    return detections


@app.post("/detect")
async def detect(file: UploadFile = File(...)):
    contents = await file.read()
    try:
        img = ImageOps.exif_transpose(Image.open(io.BytesIO(contents))).convert("RGB")
    except Exception:
        raise HTTPException(status_code=400, detail="That file is not a readable image.")
    detections = await run_in_threadpool(analyze, img)
    return {"image_id": file.filename, "detections": detections}
