from fastapi import FastAPI, UploadFile
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origins=["*"],
                   allow_methods=["*"], allow_headers=["*"])

@app.post("/detect")
async def detect(file: UploadFile):
    return {"image_id": "mock", "detections": [
        {"label": "plastic_bottle", "confidence": 0.9,
         "box": [50, 60, 200, 300], "action": "reuse",
         "tip": "Reuse as a planter"}]}
