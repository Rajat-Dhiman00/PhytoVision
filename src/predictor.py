from __future__ import annotations

import base64
import io
import logging
import os
import threading
from pathlib import Path
from typing import Any

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from PIL import Image

from src.disease_info import (
    DEFAULT_CONFIDENCE_THRESHOLD,
    IMG_SIZE,
    PT_MODEL_PATH,
    get_disease_details,
    load_class_names,
)


logger = logging.getLogger(__name__)


class LeafDiseasePredictor:
    """Lazy-loading PyTorch MobileNetV2 leaf disease predictor with GPU/CPU fallback."""

    BOTANICAL_KEYWORDS = {
        "cabbage", "broccoli", "cauliflower", "zucchini", "squash", "cucumber",
        "artichoke", "bell pepper", "cardoon", "mushroom", "granny smith",
        "strawberry", "orange", "lemon", "fig", "pineapple", "banana",
        "jackfruit", "custard apple", "pomegranate", "hay", "rapeseed",
        "daisy", "lady's slipper", "corn", "acorn", "hip", "buckeye",
        "fungus", "agaric", "gyromitra", "stinkhorn", "earthstar",
        "hen-of-the-woods", "bolete", "ear", "greenhouse",
        # Leaf-dwelling organisms frequently triggered by close-up foliage photos
        "butterfly", "lycaenid", "admiral", "ringlet", "monarch", "leafhopper",
        "lacewing", "mantis", "grasshopper", "walking stick", "leaf beetle",
        "weevil", "chameleon", "tree frog", "tailed frog", "green snake",
        "vine snake", "green mamba", "slug", "snail", "cicada", "dragonfly",
        "damselfly", "coral reef",
    }

    BOTANICAL_EXCLUSIONS = {
        "hippopotamus", "potpie", "teapot", "crock pot", "hot pot", "coffee mug",
    }

    # Unambiguous human, clothing, indoor room, electronics, UI, furniture, vehicle, and pet classes.
    # Intentionally excludes grey-cloth / texture false-friends (e.g. velvet, wool, towel, hair slide).
    NON_PLANT_KEYWORDS = {
        "person", "man", "woman", "face", "groom", "bride", "ballplayer", "scuba",
        "suit", "jersey", "shirt", "sweatshirt", "trench coat", "fur coat", "lab coat",
        "dress", "gown", "jean", "sunglass", "glasses", "mask", "gasmask", "ski mask",
        "wig", "lipstick", "necktie", "bow tie", "bolo tie", "windsor tie",
        "helmet", "bikini", "maillot", "cardigan", "abaya", "kimono", "hoodie", "pajama",
        "brassiere", "miniskirt", "neck brace", "face powder", "lotion", "sunscreen",
        "running shoe", "cowboy boot", "sandal", "loafer",
        "barber", "barbell", "dumbbell", "punching bag", "horizontal bar", "balance beam",
        "desk", "chair", "couch", "studio couch", "bed", "four-poster", "cradle", "crib",
        "dining table", "pool table", "bookcase", "wardrobe", "china cabinet",
        "entertainment center", "home theater", "table lamp", "lampshade",
        "wall clock", "analog clock", "digital clock", "digital watch",
        "refrigerator", "microwave", "dishwasher", "washer", "stove", "toaster",
        "vacuum", "electric fan", "space heater", "radiator", "sewing machine",
        "toilet seat", "bathtub", "washbasin", "medicine chest", "sliding door",
        "theater curtain", "bannister", "library", "cinema", "restaurant", "bookshop",
        "grocery store", "butcher shop", "bakery", "tobacco shop", "toyshop", "shoe shop",
        "laptop", "desktop computer", "hand-held computer", "monitor", "window screen",
        "television", "keyboard", "space bar", "mouse", "printer", "photocopier",
        "modem", "hard disc", "ipod", "cd player", "cassette", "tape player",
        "radio", "loudspeaker", "microphone", "joystick", "oscilloscope", "projector",
        "cellular telephone", "pay-phone", "dial telephone", "remote control",
        "cash machine", "vending machine", "web site", "menu", "crossword",
        "comic book", "book jacket", "notebook", "binder", "safe", "gas pump",
        "car", "cab", "minivan", "minibus", "bus", "truck", "jeep", "ambulance",
        "limousine", "convertible", "racer", "sports car", "beach wagon", "golfcart",
        "tractor", "forklift", "bicycle", "tricycle", "unicycle", "moped", "scooter",
        "airliner", "warplane", "aircraft", "train", "locomotive", "streetcar",
        "trolleybus", "submarine", "backpack", "wallet", "purse",
        "camera", "stethoscope", "syringe", "pill bottle", "band aid",
        "coffee mug", "beer bottle", "wine bottle", "pop bottle", "water bottle",
        "guitar", "piano", "violin", "cello", "rifle", "revolver", "cannon", "missile",
        "terrier", "retriever", "spaniel", "shepherd", "poodle", "hound", "bulldog",
        "husky", "malamute", "pug", "chihuahua", "beagle", "collie", "tabby",
        "persian cat", "siamese cat", "egyptian cat", "cougar", "lion", "tiger",
        "bear", "chimpanzee", "gorilla", "orangutan", "baboon", "macaque",
    }

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._model = None
        self._imagenet_model = None
        self._imagenet_cats: list[str] | None = None
        self._imagenet_tfm = None
        self._botanical_indices: list[int] = []
        self._non_plant_indices: list[int] = []
        self._non_plant_set: set[int] = set()
        self._botanical_set: set[int] = set()
        self._torch = None
        self._device = None
        env_mode = os.getenv("PHYTOVISION_DEVICE", "auto").strip().lower()
        self._device_mode: str = env_mode if env_mode in {"auto", "cpu", "gpu"} else "auto"
        self._fallback_reason: str | None = None
        self._pt_transform = None
        self.class_names = load_class_names()

    @property
    def is_model_available(self) -> bool:
        return PT_MODEL_PATH.is_file()

    @property
    def active_model_name(self) -> str:
        return PT_MODEL_PATH.name

    def _get_torch(self) -> Any:
        if self._torch is None:
            import torch
            self._torch = torch
        return self._torch

    def _detect_hardware(self) -> dict[str, Any]:
        torch = self._get_torch()
        cuda_avail = bool(torch.cuda.is_available())
        mps_avail = bool(getattr(torch.backends, "mps", None) and torch.backends.mps.is_available())
        if cuda_avail:
            gpu_backend: str | None = "cuda"
            try:
                gpu_name: str | None = str(torch.cuda.get_device_name(0))
            except Exception:
                gpu_name = "CUDA GPU"
        elif mps_avail:
            gpu_backend = "mps"
            gpu_name = "Apple Silicon (MPS)"
        else:
            gpu_backend = None
            gpu_name = None
        return {
            "gpu_available": gpu_backend is not None,
            "gpu_backend": gpu_backend,
            "gpu_name": gpu_name,
        }

    def _resolve_target_device(self, mode: str) -> tuple[Any, str | None]:
        torch = self._get_torch()
        hw = self._detect_hardware()
        if mode == "cpu":
            return torch.device("cpu"), None
        if hw["gpu_available"] and hw["gpu_backend"]:
            return torch.device(hw["gpu_backend"]), None
        if mode == "gpu":
            return torch.device("cpu"), "No CUDA or MPS GPU detected — running on CPU."
        return torch.device("cpu"), None

    def _move_models_to_device(self, target_device: Any) -> tuple[Any, str | None]:
        torch = self._get_torch()
        try:
            if self._model is not None:
                self._model.to(target_device)
            if self._imagenet_model is not None:
                self._imagenet_model.to(target_device)
            return target_device, None
        except Exception as exc:
            logger.warning("Failed to move models to %s (%s); falling back to CPU.", target_device, exc)
            cpu_dev = torch.device("cpu")
            if self._model is not None:
                self._model.to(cpu_dev)
            if self._imagenet_model is not None:
                self._imagenet_model.to(cpu_dev)
            return cpu_dev, f"GPU initialization failed ({exc}) — safely fell back to CPU."

    def _fallback_to_cpu(self, reason: str) -> None:
        torch = self._get_torch()
        cpu_dev = torch.device("cpu")
        self._device = cpu_dev
        self._fallback_reason = f"GPU runtime error ({reason}) — safely fell back to CPU."
        if self._model is not None:
            self._model.to(cpu_dev)
        if self._imagenet_model is not None:
            self._imagenet_model.to(cpu_dev)

    def get_device_status(self) -> dict[str, Any]:
        hw = self._detect_hardware()
        if self._device is not None:
            active_type = self._device.type
            fallback_reason = self._fallback_reason
        else:
            resolved, fallback_reason = self._resolve_target_device(self._device_mode)
            active_type = resolved.type

        if active_type == "cuda":
            label = f"{hw['gpu_name'] or 'CUDA GPU'} (CUDA)"
        elif active_type == "mps":
            label = f"{hw['gpu_name'] or 'Apple Silicon'} (MPS)"
        else:
            label = "CPU Mode" if hw["gpu_available"] else "CPU Mode (No GPU)"

        return {
            "device": active_type,
            "device_mode": self._device_mode,
            "device_label": label,
            "gpu_available": hw["gpu_available"],
            "gpu_name": hw["gpu_name"],
            "gpu_backend": hw["gpu_backend"],
            "fallback_reason": fallback_reason,
        }

    def set_device_mode(self, mode: str) -> dict[str, Any]:
        normalized = mode.strip().lower()
        if normalized not in {"auto", "cpu", "gpu"}:
            raise ValueError(f"Unsupported device mode '{mode}'. Choose 'auto', 'cpu', or 'gpu'.")

        with self._lock:
            self._device_mode = normalized
            target_device, resolve_reason = self._resolve_target_device(normalized)
            if self._model is not None:
                actual_device, move_reason = self._move_models_to_device(target_device)
                self._device = actual_device
                self._fallback_reason = move_reason or resolve_reason
            else:
                self._device = target_device
                self._fallback_reason = resolve_reason
            return self.get_device_status()

    def _ensure_loaded(self) -> None:
        if self._model is not None:
            return
        if PT_MODEL_PATH.is_file():
            self._load_pytorch(PT_MODEL_PATH)
            return
        raise FileNotFoundError(
            "No trained model found. Run 'python train.py' or place plant_leaf_mobilenetv2.pt in models/."
        )

    def _init_imagenet_guardrail(self, torch: Any, models: Any) -> None:
        """Load pretrained ImageNet MobileNetV2 from cache or local checkpoints without failing silently."""
        weights = models.MobileNet_V2_Weights.DEFAULT
        self._imagenet_cats = [str(c) for c in weights.meta["categories"]]
        self._imagenet_tfm = weights.transforms()

        imagenet_model = None
        try:
            imagenet_model = models.mobilenet_v2(weights=weights)
        except Exception as exc:
            logger.warning("Failed to load MobileNet_V2_Weights.DEFAULT directly (%s); checking local cache.", exc)
            ckpt_name = Path(weights.url).name
            candidates = [
                Path(torch.hub.get_dir()) / "checkpoints" / ckpt_name,
                Path.home() / ".cache" / "torch" / "hub" / "checkpoints" / ckpt_name,
                PT_MODEL_PATH.parent / ckpt_name,
            ]
            for ckpt_path in candidates:
                if ckpt_path.is_file():
                    try:
                        m = models.mobilenet_v2(weights=None)
                        m.load_state_dict(torch.load(ckpt_path, map_location="cpu", weights_only=True))
                        imagenet_model = m
                        logger.info("Loaded ImageNet guardrail weights from local cache: %s", ckpt_path)
                        break
                    except Exception as cache_exc:
                        logger.warning("Failed loading cached weights %s: %s", ckpt_path, cache_exc)

        if imagenet_model is None:
            logger.warning("ImageNet semantic guardrail disabled: weights unavailable offline.")
            self._imagenet_model = None
            return

        try:
            self._imagenet_model = imagenet_model.to(self._device).eval()
        except Exception as exc:
            logger.warning("ImageNet GPU placement failed (%s); falling back to CPU.", exc)
            self._fallback_to_cpu(str(exc))
            self._imagenet_model = imagenet_model.to(self._device).eval()
        cats_lower = [c.lower() for c in self._imagenet_cats]
        self._botanical_indices = [
            i for i, lbl in enumerate(cats_lower)
            if lbl not in self.BOTANICAL_EXCLUSIONS
            and any(kw in lbl for kw in self.BOTANICAL_KEYWORDS)
        ]
        self._botanical_set = set(self._botanical_indices)
        self._non_plant_indices = [
            i for i, lbl in enumerate(cats_lower)
            if i not in self._botanical_set
            and any(kw in lbl for kw in self.NON_PLANT_KEYWORDS)
        ]
        self._non_plant_set = set(self._non_plant_indices)

    def _load_pytorch(self, pt_path: Path | None = None) -> None:
        import torch
        import torch.nn as nn
        from torchvision import models, transforms

        self._torch = torch
        model_path = pt_path or PT_MODEL_PATH
        target_device, resolve_reason = self._resolve_target_device(self._device_mode)
        ckpt = torch.load(model_path, map_location="cpu", weights_only=True)
        self.class_names = ckpt.get("class_names", load_class_names())

        model = models.mobilenet_v2(weights=None)
        in_features = model.classifier[1].in_features
        hidden_dim = ckpt["state_dict"]["classifier.1.weight"].shape[0]
        out_dim = ckpt["state_dict"]["classifier.4.weight"].shape[0]
        model.classifier = nn.Sequential(
            nn.Dropout(0.3),
            nn.Linear(in_features, hidden_dim),
            nn.ReLU(inplace=True),
            nn.Dropout(0.2),
            nn.Linear(hidden_dim, out_dim),
        )
        model.load_state_dict(ckpt["state_dict"])
        model.eval()
        self._model = model
        actual_device, move_reason = self._move_models_to_device(target_device)
        self._device = actual_device
        self._fallback_reason = move_reason or resolve_reason
        self._pt_transform = transforms.Compose([
            transforms.Resize(IMG_SIZE),
            transforms.ToTensor(),
            transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
        ])
        self._init_imagenet_guardrail(torch, models)

    def _make_gradcam_pytorch(self, pil_image: Image.Image) -> np.ndarray | None:
        torch = self._torch
        image = pil_image.convert("RGB").resize(IMG_SIZE)
        tensor = self._pt_transform(image).unsqueeze(0).to(self._device)

        activations = []
        gradients = []

        target_layer = self._model.features[-1]
        fwd_handle = target_layer.register_forward_hook(lambda _m, _i, out: activations.append(out))
        bwd_handle = target_layer.register_full_backward_hook(
            lambda _m, _gi, gout: gradients.append(gout[0])
        )

        try:
            self._model.zero_grad()
            logits = self._model(tensor)
            class_id = int(torch.argmax(logits[0]).item())
            logits[0, class_id].backward()
        finally:
            fwd_handle.remove()
            bwd_handle.remove()

        if not activations or not gradients:
            return None

        acts = activations[0].detach()[0]
        grads = gradients[0].detach()[0]
        weights = grads.mean(dim=(1, 2), keepdim=True)
        cam = torch.relu((weights * acts).sum(dim=0))
        cam = cam / (cam.max() + 1e-8)

        cam_resized = np.asarray(
            Image.fromarray((cam.cpu().numpy() * 255).astype(np.uint8)).resize(IMG_SIZE, Image.BILINEAR),
            dtype=np.float32,
        ) / 255.0
        heat_rgb = plt.cm.jet(cam_resized)[..., :3]
        original = np.asarray(image, dtype=np.float32) / 255.0
        overlay = np.clip(0.6 * original + 0.4 * heat_rgb, 0, 1)
        return (overlay * 255).astype(np.uint8)

    # Smooth temperature scaling constants calibrated empirically across all 38 PlantVillage classes.
    # Uncalibrated MobileNetV2 logits frequently reach margins of 10-25, saturating softmax at 100.0%.
    # Dividing all logits by a single positive scalar T_eff > 0 preserves exact top-1/top-3 rank order.
    _CALIBRATION_BASE_TEMP = 1.40
    _CALIBRATION_MARGIN_KNEE = 4.0
    _CALIBRATION_MARGIN_SLOPE = 0.18

    @classmethod
    def _calibrate_logits(cls, logits: np.ndarray) -> np.ndarray:
        """Apply monotonic margin-aware temperature scaling to logits before softmax."""
        top2 = np.partition(logits, -2)[-2:]
        margin = float(top2[1] - top2[0])
        temp = cls._CALIBRATION_BASE_TEMP + cls._CALIBRATION_MARGIN_SLOPE * max(
            0.0, margin - cls._CALIBRATION_MARGIN_KNEE
        )
        scaled = logits / temp
        shifted = scaled - np.max(scaled)
        exp = np.exp(shifted)
        return exp / np.sum(exp)

    @staticmethod
    def _array_to_data_url(arr: np.ndarray) -> str:
        buf = io.BytesIO()
        Image.fromarray(arr).save(buf, format="PNG")
        encoded = base64.b64encode(buf.getvalue()).decode("ascii")
        return f"data:image/png;base64,{encoded}"

    @staticmethod
    def _compute_color_and_structure(rgb_image: Image.Image) -> dict[str, float]:
        arr = np.asarray(rgb_image.resize((112, 112)), dtype=np.float32) / 255.0
        r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
        exg = 2.0 * g - r - b
        cmax = np.maximum(np.maximum(r, g), b)
        cmin = np.minimum(np.minimum(r, g), b)
        delta = cmax - cmin
        sat = np.where(cmax > 0, delta / (cmax + 1e-6), 0)

        hue = np.zeros_like(cmax)
        mask = delta > 1e-4
        rm = (cmax == r) & mask
        gm = (cmax == g) & mask
        bm = (cmax == b) & mask
        hue[rm] = 60.0 * (((g[rm] - b[rm]) / delta[rm]) % 6.0)
        hue[gm] = 60.0 * (((b[gm] - r[gm]) / delta[gm]) + 2.0)
        hue[bm] = 60.0 * (((r[bm] - g[bm]) / delta[bm]) + 4.0)

        # Macro spatial contrast over 8x8 blocks rejects blank frames, walls, and solid shirts
        gray = 0.299 * r + 0.587 * g + 0.114 * b
        block_std = float(gray.reshape(14, 8, 14, 8).mean(axis=(1, 3)).std())

        # True chlorophyll hue (sat > 0.13 ignores slight green white-balance tint on white walls)
        is_true_green = (hue >= 48.0) & (hue <= 165.0) & (sat > 0.13) & (cmax > 0.10) & (exg > 0.01)
        # Softer green for pale, dusty, or sun-glared leaves
        is_pale_green = (hue >= 48.0) & (hue <= 165.0) & (sat > 0.075) & (cmax > 0.10) & (exg > -0.01)
        # Yellow chlorosis without matching skin tones or tan walls
        is_yellow = (hue >= 38.0) & (hue < 48.0) & (sat > 0.26) & (g > b * 1.30) & (r > b * 1.35)

        # YCbCr human skin locus
        r255, g255, b255 = r * 255.0, g * 255.0, b * 255.0
        y_luma = 0.299 * r255 + 0.587 * g255 + 0.114 * b255
        cb = 128.0 - 0.168736 * r255 - 0.331264 * g255 + 0.5 * b255
        cr = 128.0 + 0.5 * r255 - 0.418688 * g255 - 0.081312 * b255
        is_skin = (y_luma > 55) & (cb >= 77) & (cb <= 127) & (cr >= 133) & (cr <= 173) & (cr > cb + 10)

        h0, h1 = int(112 * 0.2), int(112 * 0.8)
        true_green = float(is_true_green.mean())
        pale_green = float(is_pale_green.mean())
        yellow = float(is_yellow.mean())

        return {
            "block_std": block_std,
            "true_green": true_green,
            "pale_green": pale_green,
            "yellow": yellow,
            "foliage_score": max(true_green, 0.7 * pale_green) + 0.6 * yellow,
            "center_true_green": float((is_true_green | is_yellow)[h0:h1, h0:h1].mean()),
            "center_pale_green": float((is_pale_green | is_yellow)[h0:h1, h0:h1].mean()),
            "skin_ratio": float(is_skin.mean()),
        }

    def _check_plant_presence(self, pil_image: Image.Image) -> tuple[bool, str | None]:
        rgb = pil_image.convert("RGB")
        sig = self._compute_color_and_structure(rgb)

        if sig["block_std"] < 0.012:
            return False, "No plant foliage detected (image appears blank or uniformly textured)."

        if self._imagenet_model is not None and self._imagenet_cats is not None:
            torch = self._torch
            base_tensor = self._imagenet_tfm(rgb).unsqueeze(0)
            try:
                x = base_tensor.to(self._device)
                with torch.no_grad():
                    in_probs = torch.softmax(self._imagenet_model(x), dim=1)[0].cpu().numpy()
            except Exception as exc:
                if self._device.type != "cpu":
                    logger.warning("ImageNet inference failed on %s (%s); falling back to CPU.", self._device, exc)
                    self._fallback_to_cpu(str(exc))
                    x = base_tensor.to(self._device)
                    with torch.no_grad():
                        in_probs = torch.softmax(self._imagenet_model(x), dim=1)[0].cpu().numpy()
                else:
                    raise

            bot_prob = float(in_probs[self._botanical_indices].sum())
            non_prob = float(in_probs[self._non_plant_indices].sum())
            top10 = np.argsort(in_probs)[::-1][:10]
            top10_non = sum(1 for i in top10 if int(i) in self._non_plant_set)
            top10_bot = sum(1 for i in top10 if int(i) in self._botanical_set)
            top1_idx = int(top10[0])
            top1_prob = float(in_probs[top1_idx])
            top1_lbl = self._imagenet_cats[top1_idx].lower()

            if top1_idx in self._non_plant_set and bot_prob < 0.12 and (
                top1_prob >= 0.22 or (top1_prob >= 0.15 and sig["true_green"] < 0.15)
            ):
                return False, f"No plant detected (image appears to show {top1_lbl})."

            if sig["true_green"] < 0.50:
                if (non_prob >= 0.28 and bot_prob < 0.08 and top10_non >= 3 and top10_bot <= 1) or (
                    top10_non >= 5 and bot_prob < 0.10 and top10_bot <= 1
                ):
                    return False, f"No plant detected (image appears to be an indoor or non-plant scene: {top1_lbl})."
            elif non_prob >= 0.38 and bot_prob < 0.08 and top10_non >= 6 and top10_bot <= 1:
                return False, f"No plant detected (image appears to be an indoor or non-plant scene: {top1_lbl})."

            if sig["foliage_score"] < 0.05 and bot_prob < 0.12:
                return False, "No plant foliage detected (image appears to be a person, room, or non-plant object)."

            if (
                sig["skin_ratio"] > 0.30
                and sig["true_green"] < 0.10
                and sig["center_true_green"] < 0.12
                and bot_prob < 0.15
                and (non_prob >= 0.20 or sig["pale_green"] < 0.06)
            ):
                return False, "No plant foliage detected (image appears to show skin or warm indoor lighting rather than plant leaves)."

            return True, None

        # Offline fallback when ImageNet semantic weights are unavailable
        if sig["foliage_score"] < 0.07:
            return False, "No plant foliage detected (image appears to be a person, room, or non-plant object)."
        if sig["skin_ratio"] > 0.20 and sig["true_green"] < 0.10 and sig["center_true_green"] < 0.12:
            return False, "No plant foliage detected (image appears to show skin or warm indoor lighting rather than plant leaves)."
        if sig["true_green"] < 0.05 and sig["center_pale_green"] < 0.12:
            return False, "No plant foliage detected in the center framing box."

        return True, None

    def predict(
        self,
        pil_image: Image.Image,
        threshold: float = DEFAULT_CONFIDENCE_THRESHOLD,
    ) -> dict[str, Any]:
        with self._lock:
            self._ensure_loaded()
            image = pil_image.convert("RGB").resize(IMG_SIZE)

            is_plant, no_plant_reason = self._check_plant_presence(pil_image)
            active_dev = self._device.type if self._device is not None else "cpu"
            if not is_plant:
                return {
                    "no_plant": True,
                    "no_plant_reason": no_plant_reason,
                    "predicted_class": "no_plant",
                    "confidence": 0.0,
                    "confidence_pct": 0.0,
                    "uncertain": True,
                    "threshold": threshold,
                    "top3": [],
                    "all_scores": {cls: 0.0 for cls in self.class_names},
                    "disease_info": {
                        "severity": "No plant detected",
                        "symptoms": no_plant_reason or "No crop foliage detected.",
                        "action": "Hold camera 20-30 cm from a single plant leaf under good lighting.",
                    },
                    "original_image": self._array_to_data_url(np.asarray(image, dtype=np.uint8)),
                    "gradcam_image": None,
                    "inference_device": active_dev,
                }

            torch = self._torch
            base_tensor = self._pt_transform(image).unsqueeze(0)
            try:
                tensor = base_tensor.to(self._device)
                with torch.no_grad():
                    logits = self._model(tensor)[0].cpu().numpy()
            except Exception as exc:
                if self._device.type != "cpu":
                    logger.warning("PyTorch inference failed on %s (%s); falling back to CPU.", self._device, exc)
                    self._fallback_to_cpu(str(exc))
                    tensor = base_tensor.to(self._device)
                    with torch.no_grad():
                        logits = self._model(tensor)[0].cpu().numpy()
                else:
                    raise
            probs = self._calibrate_logits(logits)

            num_classes = len(self.class_names)
            top_ids = np.argsort(probs)[::-1][: min(3, num_classes)]
            best = int(top_ids[0])
            predicted_class = self.class_names[best]
            confidence = float(probs[best])
            uncertain = confidence < threshold

            gradcam_data_url = None
            if not uncertain:
                try:
                    overlay = self._make_gradcam_pytorch(pil_image)
                    if overlay is not None:
                        gradcam_data_url = self._array_to_data_url(overlay)
                except Exception as exc:
                    if self._device is not None and self._device.type != "cpu":
                        logger.warning("Grad-CAM failed on %s (%s); retrying on CPU.", self._device, exc)
                        try:
                            self._fallback_to_cpu(str(exc))
                            overlay = self._make_gradcam_pytorch(pil_image)
                            if overlay is not None:
                                gradcam_data_url = self._array_to_data_url(overlay)
                        except Exception:
                            gradcam_data_url = None
                    else:
                        gradcam_data_url = None

            info = get_disease_details(predicted_class)
            active_dev = self._device.type if self._device is not None else "cpu"
            return {
                "no_plant": False,
                "no_plant_reason": None,
                "predicted_class": predicted_class,
                "confidence": confidence,
                "confidence_pct": round(confidence * 100, 2),
                "uncertain": uncertain,
                "threshold": threshold,
                "top3": [
                    {
                        "label": self.class_names[int(i)],
                        "score": float(probs[int(i)]),
                        "pct": round(float(probs[int(i)]) * 100, 2),
                    }
                    for i in top_ids
                ],
                "all_scores": {
                    self.class_names[i]: round(float(probs[i]) * 100, 2)
                    for i in range(num_classes)
                },
                "disease_info": {
                    "severity": info.get("severity", "Not available"),
                    "symptoms": info.get("symptoms", "Not available"),
                    "action": info.get("action", "Consult an agricultural specialist."),
                },
                "original_image": self._array_to_data_url(np.asarray(image, dtype=np.uint8)),
                "gradcam_image": gradcam_data_url,
                "inference_device": active_dev,
            }
