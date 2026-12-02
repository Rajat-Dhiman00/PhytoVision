import asyncio
import io
import sys
import unittest
from pathlib import Path

import numpy as np
from PIL import Image
from starlette.datastructures import UploadFile

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

import app as app_mod
from src.disease_info import SAMPLES_DIR


class PhytoVisionBackendTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.predictor = app_mod.predictor
        cls.predictor._ensure_loaded()

    def test_health_and_classes(self) -> None:
        health = app_mod.health()
        self.assertEqual(health["status"], "ok")
        self.assertTrue(health["model_ready"])
        self.assertEqual(health["model_path"], "plant_leaf_mobilenetv2.pt")
        self.assertEqual(len(health["classes"]), 38)
        self.assertIn(health["device"], ("cuda", "mps", "cpu"))

    def test_all_38_samples_and_fallback(self) -> None:
        orig_dir = app_mod.DATASET_DIR
        try:
            app_mod.DATASET_DIR = ROOT_DIR / "__missing_dataset__"
            classes = app_mod.health()["classes"]
            self.assertEqual(len(classes), 38)
            for cls_name in classes:
                resp = app_mod.sample_image(cls_name)
                resolved = Path(resp.path)
                self.assertTrue(resolved.is_file(), f"Missing sample for {cls_name}")
                self.assertEqual(resolved.parent, SAMPLES_DIR)
        finally:
            app_mod.DATASET_DIR = orig_dir

    def test_calibrated_prediction_and_gradcam(self) -> None:
        sample_path = SAMPLES_DIR / "Grape___Black_rot.jpg"
        self.assertTrue(sample_path.is_file())
        img = Image.open(sample_path).convert("RGB")
        res = self.predictor.predict(img, threshold=0.60)
        self.assertFalse(res["no_plant"])
        self.assertEqual(res["predicted_class"], "Grape___Black_rot")
        self.assertGreater(res["confidence_pct"], 60.0)
        self.assertLess(res["confidence_pct"], 100.0)
        self.assertFalse(res["uncertain"])
        self.assertEqual(len(res["top3"]), 3)
        self.assertIsNotNone(res["gradcam_image"])
        self.assertTrue(res["gradcam_image"].startswith("data:image/png;base64,"))

    def test_threshold_marks_uncertain(self) -> None:
        sample_bytes = (SAMPLES_DIR / "Tomato___Early_blight.jpg").read_bytes()
        upload = UploadFile(filename="tomato.jpg", file=io.BytesIO(sample_bytes))
        res = asyncio.run(app_mod.predict(file=upload, threshold=0.85))
        self.assertFalse(res["no_plant"])
        self.assertEqual(res["predicted_class"], "Tomato___Early_blight")
        self.assertLess(res["confidence_pct"], 85.0)
        self.assertTrue(res["uncertain"])
        self.assertIsNone(res["gradcam_image"])

    def test_non_plant_guardrail_rejects_skin_and_indoor_frame(self) -> None:
        rng = np.random.default_rng(7)
        # Synthetic warm indoor skin-tone + neutral room frame
        frame = np.zeros((224, 224, 3), dtype=np.float32)
        frame[:, :112] = [195, 145, 110]
        frame[:, 112:] = [215, 210, 200]
        frame += rng.normal(0, 6, frame.shape)
        img = Image.fromarray(np.clip(frame, 0, 255).astype(np.uint8))
        res = self.predictor.predict(img, threshold=0.60)
        self.assertTrue(res["no_plant"])
        self.assertEqual(res["predicted_class"], "no_plant")
        self.assertIsNotNone(res["no_plant_reason"])
        self.assertIsNone(res["gradcam_image"])

    def test_cpu_device_mode_and_restore(self) -> None:
        orig_mode = self.predictor._device_mode
        try:
            cpu_status = self.predictor.set_device_mode("cpu")
            self.assertEqual(cpu_status["device"], "cpu")
            img = Image.open(SAMPLES_DIR / "Tomato___Early_blight.jpg").convert("RGB")
            res = self.predictor.predict(img, threshold=0.60)
            self.assertEqual(res["inference_device"], "cpu")
            self.assertFalse(res["no_plant"])
            self.assertEqual(res["predicted_class"], "Tomato___Early_blight")
        finally:
            self.predictor.set_device_mode(orig_mode)


if __name__ == "__main__":
    unittest.main()
