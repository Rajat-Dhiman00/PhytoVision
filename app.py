import io
import json
from collections import Counter
from pathlib import Path

import numpy as np
import uvicorn
from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from PIL import Image, ImageOps, UnidentifiedImageError

from src.disease_info import (
    ARTIFACTS_DIR,
    DATASET_DIR,
    DEFAULT_CONFIDENCE_THRESHOLD,
    DISEASE_INFO,
    SAMPLES_DIR,
    load_class_names,
)
from src.predictor import LeafDiseasePredictor

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
IMAGE_EXTS = (".jpg", ".jpeg", ".png", ".bmp", ".webp")

app = FastAPI(
    title="PhytoVision Pro - Plant Leaf Disease Detection",
    description=(
        "Standalone local web application for 38-class crop leaf disease detection "
        "with calibrated MobileNetV2, Grad-CAM explainability, and multi-signal non-plant guardrails."
    ),
    version="1.2.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

predictor = LeafDiseasePredictor()
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")
if ARTIFACTS_DIR.is_dir():
    app.mount("/artifacts", StaticFiles(directory=str(ARTIFACTS_DIR)), name="artifacts")


def _get_dataset_counts() -> dict[str, int]:
    counts: Counter[str] = Counter()
    if DATASET_DIR.is_dir():
        for cls_dir in sorted(DATASET_DIR.iterdir()):
            if cls_dir.is_dir():
                counts[cls_dir.name] = sum(
                    1
                    for f in cls_dir.iterdir()
                    if f.is_file() and f.suffix.lower() in IMAGE_EXTS
                )
        if counts:
            return dict(counts)

    metrics_file = ARTIFACTS_DIR / "metrics.json"
    if metrics_file.is_file():
        with open(metrics_file, "r", encoding="utf-8") as f:
            metrics = json.load(f)
        per_class = metrics.get("per_class", {})
        if isinstance(per_class, dict) and per_class:
            return {
                name: int(round(info.get("support", 0) * 5))
                for name, info in per_class.items()
            }

    return {name: 0 for name in load_class_names()}


@app.get("/")
@app.get("/scan")
@app.get("/dashboard")
@app.get("/guide")
def index() -> FileResponse:
    return FileResponse(
        STATIC_DIR / "index.html",
        headers={"Cache-Control": "no-store, no-cache, must-revalidate"},
    )


@app.get("/api/health")
def health() -> dict:
    return {
        "status": "ok",
        "model_ready": predictor.is_model_available,
        "model_path": predictor.active_model_name,
        "classes": predictor.class_names,
        "default_threshold": DEFAULT_CONFIDENCE_THRESHOLD,
        "disease_info": DISEASE_INFO,
        **predictor.get_device_status(),
    }


@app.get("/api/dataset-stats")
def dataset_stats() -> dict:
    counts = _get_dataset_counts()
    total = sum(counts.values())
    train_est = int(round(total * 0.8))
    val_est = total - train_est
    metrics = None
    metrics_file = ARTIFACTS_DIR / "metrics.json"
    if metrics_file.is_file():
        with open(metrics_file, "r", encoding="utf-8") as f:
            metrics = json.load(f)
    return {
        "total_images": total,
        "train_split_est": train_est,
        "val_split_est": val_est,
        "class_counts": counts,
        "has_local_artifacts": ARTIFACTS_DIR.is_dir() and any(ARTIFACTS_DIR.glob("*.png")),
        "metrics": metrics,
    }


@app.get("/api/sample/{class_name}")
def sample_image(class_name: str) -> FileResponse:
    target = class_name.lower().strip()
    if DATASET_DIR.is_dir():
        for d in DATASET_DIR.iterdir():
            if d.is_dir() and d.name.lower() == target:
                files = sorted(f for f in d.iterdir() if f.is_file() and f.suffix.lower() in IMAGE_EXTS)
                if files:
                    return FileResponse(files[0])
    if SAMPLES_DIR.is_dir():
        for f in sorted(SAMPLES_DIR.iterdir()):
            if f.is_file() and f.suffix.lower() in IMAGE_EXTS and f.stem.lower() == target:
                return FileResponse(f)
    raise HTTPException(status_code=404, detail=f"No sample images found for '{class_name}'.")


@app.post("/api/predict")
async def predict(
    file: UploadFile = File(...),
    threshold: float = Query(DEFAULT_CONFIDENCE_THRESHOLD, ge=0.0, le=1.0),
) -> dict:
    if not predictor.is_model_available:
        raise HTTPException(
            status_code=503,
            detail=(
                f"Model file '{predictor.active_model_name}' is missing. "
                "Run 'python train.py' or place your trained .pt model in models/."
            ),
        )

    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    try:
        image = Image.open(io.BytesIO(raw))
        image.load()
        image = ImageOps.exif_transpose(image)
    except (UnidentifiedImageError, OSError) as exc:
        raise HTTPException(status_code=400, detail=f"Invalid image file: {exc}") from exc

    rgb = image.convert("RGB")
    arr = np.asarray(rgb, dtype=np.float32)
    result = predictor.predict(rgb, threshold=threshold)
    result["image_meta"] = {
        "filename": file.filename or "upload.png",
        "width": image.width,
        "height": image.height,
        "format": image.format or "Unknown",
        "mean_brightness": round(float(arr.mean()), 1),
    }
    return result


if __name__ == "__main__":
    uvicorn.run("app:app", host="127.0.0.1", port=8000, reload=False)
