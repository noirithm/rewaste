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


from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from ultralytics import YOLO
import cv2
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
model = YOLO("best.pt")

# Contamination-aware mapping function for 8 classes
def get_waste_advice(label: str):
    label_clean = label.lower().strip()
    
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
        "organic waste": {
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

@app.post("/detect")
async def detect(file: UploadFile = File(...)):
    # Reading the raw uploaded image bytes
    contents = await file.read()
    nparr = np.frombuffer(contents, np.uint8)
    image = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

    # Run the YOLOv8 AI model on the image
    results = model(image)

    # Formatting the predictions 
    detections = []
    for r in results:
        for box in r.boxes:
            xyxy = [int(coord) for coord in box.xyxy[0].tolist()]
            conf = float(box.conf[0])
            cls_id = int(box.cls[0])
            label = model.names[cls_id]

            # Getting the custom action and tip based on contamination rules
            advice = get_waste_advice(label)

            detections.append({
                "label": label,
                "confidence": round(conf, 2),
                "box": xyxy,
                "action": advice["action"],
                "tip": advice["tip"]
            })

    return {
        "image_id": file.filename,
        "detections": detections
    }