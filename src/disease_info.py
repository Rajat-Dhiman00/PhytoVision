import json
import re
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
MODELS_DIR = BASE_DIR / "models"
PT_MODEL_PATH = MODELS_DIR / "plant_leaf_mobilenetv2.pt"
CLASS_NAMES_PATH = MODELS_DIR / "plant_leaf_class_names.json"
SAMPLES_DIR = BASE_DIR / "assets" / "samples"
PLANTVILLAGE_DIR = BASE_DIR / "PlantVillage"
DATASET_DIR = PLANTVILLAGE_DIR
ARTIFACTS_DIR = BASE_DIR / "artifacts"

IMG_SIZE = (224, 224)
DEFAULT_CONFIDENCE_THRESHOLD = 0.60

DEFAULT_CLASS_NAMES = [
    "Apple___Apple_scab",
    "Apple___Black_rot",
    "Apple___Cedar_apple_rust",
    "Apple___healthy",
    "Blueberry___healthy",
    "Cherry_(including_sour)___Powdery_mildew",
    "Cherry_(including_sour)___healthy",
    "Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot",
    "Corn_(maize)___Common_rust_",
    "Corn_(maize)___Northern_Leaf_Blight",
    "Corn_(maize)___healthy",
    "Grape___Black_rot",
    "Grape___Esca_(Black_Measles)",
    "Grape___Leaf_blight_(Isariopsis_Leaf_Spot)",
    "Grape___healthy",
    "Orange___Haunglongbing_(Citrus_greening)",
    "Peach___Bacterial_spot",
    "Peach___healthy",
    "Pepper,_bell___Bacterial_spot",
    "Pepper,_bell___healthy",
    "Potato___Early_blight",
    "Potato___Late_blight",
    "Potato___healthy",
    "Raspberry___healthy",
    "Soybean___healthy",
    "Squash___Powdery_mildew",
    "Strawberry___Leaf_scorch",
    "Strawberry___healthy",
    "Tomato___Bacterial_spot",
    "Tomato___Early_blight",
    "Tomato___Late_blight",
    "Tomato___Leaf_Mold",
    "Tomato___Septoria_leaf_spot",
    "Tomato___Spider_mites Two-spotted_spider_mite",
    "Tomato___Target_Spot",
    "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "Tomato___Tomato_mosaic_virus",
    "Tomato___healthy",
]

DISEASE_INFO = {
    "healthy": {
        "severity": "No disease detected by the model",
        "symptoms": "The submitted image resembles healthy crop foliage learned during training.",
        "action": (
            "Continue balanced nutrition, suitable irrigation and routine field monitoring. "
            "A model prediction does not guarantee that the plant is disease-free."
        ),
    },
}


def format_class_name(name: str) -> str:
    """Converts raw dataset class name (e.g. Tomato___Early_blight) into human-readable title."""
    clean = name.replace("___", " - ").replace("_", " ").strip()
    return re.sub(r"\s+", " ", clean)


def get_disease_details(class_name: str) -> dict[str, str]:
    """Returns disease information for any class, falling back to a structured description."""
    key = class_name.lower().strip()
    if key in DISEASE_INFO:
        return DISEASE_INFO[key]

    formatted = format_class_name(class_name)
    if "healthy" in key:
        return {
            "severity": "Healthy / No visible lesions",
            "symptoms": f"The leaf shows characteristics consistent with healthy {formatted}.",
            "action": "Maintain optimal irrigation, soil nutrients, and routine crop scouting.",
        }

    return {
        "severity": "Variable / Needs field inspection",
        "symptoms": f"Visual features correspond to {formatted} lesions or discoloration.",
        "action": f"Inspect affected foliage for {formatted}, isolate diseased tissue, and consult local extension guidance.",
    }


def load_class_names(path: Path = CLASS_NAMES_PATH) -> list[str]:
    if path.is_file():
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
        if isinstance(data, list) and data:
            return [str(x) for x in data]
    return list(DEFAULT_CLASS_NAMES)
