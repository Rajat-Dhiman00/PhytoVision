# PhytoVision Pro — Plant Leaf Disease Detection

A **100% standalone, offline-ready** web application and PyTorch training/evaluation suite for **38-class crop leaf disease detection** featuring calibrated MobileNetV2 predictions, Grad-CAM visual explainability, a multi-signal plant-vs-non-plant camera guardrail, and automatic **GPU / CPU hardware detection with safe CPU fallback**.

Anyone can clone this repository and run it immediately on Windows, macOS, or Linux — **with or without a GPU, and without downloading external datasets**.

## Key Features

- **38-Class Crop Pathology Model**: Trained with PyTorch MobileNetV2 transfer learning + fine-tuning on **54,305 PlantVillage images** across 14 crops (Apple, Blueberry, Cherry, Corn, Grape, Orange, Peach, Bell Pepper, Potato, Raspberry, Soybean, Squash, Strawberry, Tomato).
- **Standalone 38-Class Sample Assets**: Bundled compressed sample JPEGs in `assets/samples/` (~578 KB total across all 38 PlantVillage classes) power `/api/sample/{class_name}` and the Disease Guide out of the box when raw datasets are not present.
- **Automatic GPU / CPU Detection & Safe Fallback**: Automatically detects NVIDIA CUDA or Apple Silicon MPS at runtime and safely falls back to CPU on CPU-only laptops or if any GPU/VRAM error occurs (configurable via `PHYTOVISION_DEVICE=auto|cpu|gpu` and `--device` in `train.py` / `evaluate.py`).
- **Calibrated Confidence & Top-3 Differential**: Margin-aware temperature scaling (`T_eff = 1.40 + 0.18 * max(0, margin - 4.0)`) prevents `100.0%` softmax saturation while preserving exact Top-1/Top-3 rank order and surfacing realistic runner-up probabilities for visually similar diseases.
- **Multi-Signal Plant vs. Non-Plant Guardrail**: Combines macro spatial contrast (`block_std`), HSV chlorophyll hue / Excess Green (`ExG`) + YCbCr skin-locus filtering, and pretrained ImageNet MobileNetV2 semantic verification to reject human selfies, indoor rooms, walls, screens, and charts (`no_plant: True`).
- **Interactive Threshold, Plot Tagging & Offline Export**: Adjustable confidence threshold slider (`40%–85%`), Grad-CAM Overlay / Split-Compare sliders, custom Plot/Field tagging, downloadable HTML Diagnosis Summaries, and CSV/JSON Farm Log exports.
- **Modular Offline Frontend**: 100% offline-capable Dark Bio-Lab & Daylight UI (`static/vendor/` Tailwind + Chart.js, bilingual English / हिन्दी, Farm Dashboard, and 38-class Disease Guide).

## Model Performance

Evaluated on 10,861 stratified holdout validation images (`PlantVillage`, 20% split):

- **Validation Accuracy**: **98.55%**
- **Macro Precision**: **98.16%**
- **Macro Recall**: **98.10%**
- **Macro F1-Score**: **98.10%**

## Project Structure

```text
├── app.py                  # FastAPI server (inference, samples, dataset stats, health & SPA routes)
├── train.py                # MobileNetV2 PyTorch training & fine-tuning pipeline (--device auto|cpu|cuda|mps)
├── evaluate.py             # Evaluation & artifact plot generator (--device auto|cpu|cuda|mps)
├── run_app.bat             # Zero-config Windows launcher (auto-creates .venv & opens browser)
├── run_app.sh              # Zero-config macOS/Linux launcher (auto-creates .venv & opens browser)
├── requirements.txt        # Cross-platform Python runtime, ML & evaluation dependencies
├── LICENSE                 # MIT License
├── src/
│   ├── disease_info.py     # Shared paths, model/class loaders, and disease reference metadata
│   └── predictor.py        # Hardware-aware model loader, safe CPU fallback, guardrail, calibrated inference & Grad-CAM
├── models/
│   ├── plant_leaf_mobilenetv2.pt        # Trained 38-class PyTorch MobileNetV2 weights
│   └── plant_leaf_class_names.json      # Active 38-class label mapping
├── assets/
│   └── samples/            # Lightweight bundled sample JPEGs for all 38 PlantVillage classes
├── artifacts/              # Evaluation metrics (metrics.json) & 6 diagnostic PNG plots
├── tests/
│   └── test_app.py         # Automated unittest suite (API, samples, calibration, guardrail, CPU fallback)
└── static/
    ├── index.html          # App shell, sidebar, header, modal & toast containers
    ├── pages/              # View partials (scan.html, dashboard.html, guide.html)
    ├── css/                # Stylesheets (base.css, themes.css)
    ├── js/                 # Feature modules (state, i18n, theme, camera, gradcam, scanner, dashboard, guide, main)
    └── vendor/             # Offline local bundles (tailwindcss.js, chart.umd.min.js)
```

## Quick Start (Any Laptop — Windows, macOS, or Linux)

### Option 1: Zero-Config Launcher
- **Windows**: Double-click `run_app.bat`
- **macOS / Linux**:
  ```bash
  chmod +x run_app.sh
  ./run_app.sh
  ```
The launcher automatically creates `.venv`, installs `requirements.txt` on first run (works out-of-the-box on CPU-only laptops, Apple Silicon Macs, and CUDA GPUs), starts FastAPI, and opens `http://127.0.0.1:8000`.

### Option 2: Manual Setup
```bash
git clone <your-repo-url>
cd <repo-folder>
python -m venv .venv
# Windows: .venv\Scripts\activate   |   macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python app.py
```
*(Optional: for NVIDIA CUDA acceleration on Windows/Linux, install the matching CUDA wheel from [pytorch.org](https://pytorch.org/get-started/locally/).)*

## Automated Tests

Run the built-in `unittest` suite (no external test runner required):

```bash
python -m unittest discover -s tests -v
```

## Automatic GPU / CPU Compute Handling

- **Automatic Detection & Safe Fallback**: `LeafDiseasePredictor` automatically chooses `cuda` -> `mps` -> `cpu` based on available hardware, loads checkpoints safely via `map_location="cpu"`, and automatically falls back to CPU if any GPU initialization or runtime error occurs.
- **Environment Override**: Set `PHYTOVISION_DEVICE=cpu` (or `auto` / `gpu`) before launching `app.py` to override device selection.
- **Training / Evaluation CLI**: Pass `--device auto|cpu|cuda|mps` to `train.py` or `evaluate.py`.

## Datasets, Training & Evaluation (Optional)

Raw datasets (`PlantVillage/`) are excluded via `.gitignore` to keep the repository lightweight (~13 MB total). The bundled model in `models/` and 38 samples in `assets/samples/` run standalone without downloading any datasets.

To retrain or run full validation locally, place `PlantVillage/` in the project root:

```bash
# Run full evaluation & regenerate all 6 charts in artifacts/
python evaluate.py --device auto

# Retrain on PlantVillage (38 classes)
python train.py --dataset PlantVillage --epochs 5 --fine-tune-epochs 3 --batch-size 32 --device auto
```

## API Endpoints

- `GET /`, `/scan`, `/dashboard`, `/guide` — Web UI routes
- `GET /api/health` — Model readiness, active weights filename, class list, and detected compute status (`device`, `gpu_available`, `device_label`, etc.)
- `GET /api/dataset-stats` — Local dataset counts (or `artifacts/metrics.json` summary fallback) and evaluation metrics
- `GET /api/sample/{class_name}` — Sample image from local datasets or bundled `assets/samples/`
- `POST /api/predict?threshold=0.60` — Multipart image upload returning `no_plant`, `no_plant_reason`, `predicted_class`, calibrated `confidence`/`confidence_pct`, `top3`, `all_scores`, `disease_info`, `original_image`, `gradcam_image`, `inference_device`, and `image_meta`

## License

Licensed under the [MIT License](LICENSE).
