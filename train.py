import argparse
import json
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns
from sklearn.metrics import (
    accuracy_score,
    auc,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_curve,
)
from sklearn.model_selection import StratifiedShuffleSplit
from sklearn.preprocessing import label_binarize

from src.disease_info import (
    ARTIFACTS_DIR,
    BASE_DIR,
    CLASS_NAMES_PATH,
    DATASET_DIR,
    IMG_SIZE,
    PLANTVILLAGE_DIR,
    PT_MODEL_PATH,
)

CONFIG = {
    "batch_size": 32,
    "seed": 42,
    "validation_split": 0.20,
    "initial_epochs": 5,
    "fine_tune_epochs": 5,
}


def ensure_dataset(requested_path: Path | None = None) -> Path:
    if requested_path is not None:
        if requested_path.is_dir():
            return requested_path
        raise FileNotFoundError(f"Requested dataset folder not found: {requested_path}")

    if PLANTVILLAGE_DIR.is_dir():
        return PLANTVILLAGE_DIR
    if DATASET_DIR.is_dir():
        return DATASET_DIR
    raise FileNotFoundError(
        f"Dataset folder not found at {PLANTVILLAGE_DIR}. Pass --dataset <path> to train on a custom ImageFolder directory."
    )


def save_evaluation_artifacts(
    y_true: np.ndarray,
    y_probs: np.ndarray,
    class_names: list[str],
    history: dict[str, list[float]],
    fine_tune_start: int,
) -> None:
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    y_pred = np.argmax(y_probs, axis=1)
    num_classes = len(class_names)

    # 1. Training & Validation History Plot
    fig, ax = plt.subplots(1, 2, figsize=(13, 4))
    ax[0].plot(history["accuracy"], label="Train")
    ax[0].plot(history["val_accuracy"], label="Validation")
    ax[0].axvline(x=fine_tune_start - 1, color="gray", linestyle="--", label="Fine-Tuning")
    ax[0].set_title("Accuracy")
    ax[0].set_xlabel("Epoch")
    ax[0].legend()
    ax[0].grid(alpha=0.3)

    ax[1].plot(history["loss"], label="Train")
    ax[1].plot(history["val_loss"], label="Validation")
    ax[1].axvline(x=fine_tune_start - 1, color="gray", linestyle="--", label="Fine-Tuning")
    ax[1].set_title("Loss")
    ax[1].set_xlabel("Epoch")
    ax[1].legend()
    ax[1].grid(alpha=0.3)
    plt.tight_layout()
    plt.savefig(ARTIFACTS_DIR / "training_history.png", dpi=150)
    plt.close(fig)

    # 2. Summary Metrics & Classification Report
    summary_metrics = {
        "Accuracy": float(accuracy_score(y_true, y_pred)),
        "Macro precision": float(precision_score(y_true, y_pred, average="macro", zero_division=0)),
        "Macro recall": float(recall_score(y_true, y_pred, average="macro", zero_division=0)),
        "Macro F1": float(f1_score(y_true, y_pred, average="macro", zero_division=0)),
    }
    report_dict = classification_report(
        y_true,
        y_pred,
        labels=np.arange(num_classes),
        target_names=class_names,
        zero_division=0,
        output_dict=True,
    )
    report_str = classification_report(
        y_true,
        y_pred,
        labels=np.arange(num_classes),
        target_names=class_names,
        zero_division=0,
    )

    report_path = ARTIFACTS_DIR / "evaluation_report.txt"
    with open(report_path, "w", encoding="utf-8") as f:
        f.write("Summary Metrics:\n")
        f.write(pd.DataFrame([summary_metrics]).round(4).to_string(index=False))
        f.write("\n\nClassification Report:\n")
        f.write(report_str)
    print("\n" + report_str)

    # 3. Confusion Matrix
    cm = confusion_matrix(y_true, y_pred)
    cm_width = max(8, int(num_classes * 0.45))
    cm_height = max(6, int(num_classes * 0.38))
    fig_cm = plt.figure(figsize=(cm_width, cm_height))
    sns.heatmap(
        cm,
        annot=num_classes <= 12,
        fmt="d",
        cmap="Greens",
        xticklabels=class_names,
        yticklabels=class_names,
    )
    plt.title(f"Confusion Matrix ({num_classes} Classes)")
    plt.xlabel("Predicted Label")
    plt.ylabel("True Label")
    plt.xticks(rotation=90, fontsize=8 if num_classes > 10 else 10)
    plt.yticks(rotation=0, fontsize=8 if num_classes > 10 else 10)
    plt.tight_layout()
    plt.savefig(ARTIFACTS_DIR / "confusion_matrix.png", dpi=150)
    plt.close(fig_cm)

    # 4. ROC Curves
    y_binary = label_binarize(y_true, classes=np.arange(num_classes))
    fig_roc = plt.figure(figsize=(9, 7))
    for i, name in enumerate(class_names):
        if len(np.unique(y_binary[:, i])) < 2:
            continue
        fpr, tpr, _ = roc_curve(y_binary[:, i], y_probs[:, i])
        label_text = f"{name[:20]} (AUC={auc(fpr, tpr):.2f})"
        plt.plot(fpr, tpr, alpha=0.7, label=label_text)
    plt.plot([0, 1], [0, 1], "--", color="gray", label="Random")
    plt.xlabel("False positive rate")
    plt.ylabel("True positive rate")
    plt.title(f"One-vs-rest ROC curves ({num_classes} Classes)")
    if num_classes <= 10:
        plt.legend()
    else:
        plt.legend(bbox_to_anchor=(1.05, 1), loc="upper left", fontsize=7, ncol=2)
    plt.grid(alpha=0.3)
    plt.tight_layout()
    plt.savefig(ARTIFACTS_DIR / "roc_curves.png", dpi=150, bbox_inches="tight")
    plt.close(fig_roc)

    # 5. Per-Class F1 Score Bar Chart
    f1_items = sorted(
        [(name, float(report_dict[name]["f1-score"])) for name in class_names],
        key=lambda x: x[1],
    )
    names_sorted = [x[0].replace("___", " - ").replace("_", " ") for x in f1_items]
    scores_sorted = [x[1] for x in f1_items]

    fig_f1, ax_f1 = plt.subplots(figsize=(10, max(8, int(num_classes * 0.32))))
    colors = plt.cm.viridis(np.linspace(0.2, 0.9, len(scores_sorted)))
    bars = ax_f1.barh(names_sorted, scores_sorted, color=colors, edgecolor="none", height=0.7)
    ax_f1.set_xlim(0, 1.05)
    ax_f1.set_xlabel("F1-Score", fontsize=11, fontweight="bold")
    ax_f1.set_title(f"Per-Class F1 Performance ({num_classes} Classes)", fontsize=13, fontweight="bold")
    ax_f1.grid(axis="x", alpha=0.3, linestyle="--")
    for bar in bars:
        w = bar.get_width()
        ax_f1.text(w + 0.01, bar.get_y() + bar.get_height() / 2, f"{w:.2f}", va="center", fontsize=8)
    plt.tight_layout()
    plt.savefig(ARTIFACTS_DIR / "per_class_f1_scores.png", dpi=150)
    plt.close(fig_f1)

    # 6. Top Misclassification Confusion Pairs
    confusions = []
    for i in range(num_classes):
        for j in range(num_classes):
            if i != j and cm[i, j] > 0:
                true_c = class_names[i].split("___")[-1][:16]
                pred_c = class_names[j].split("___")[-1][:16]
                confusions.append((f"{true_c} -> {pred_c}", int(cm[i, j])))
    confusions.sort(key=lambda x: x[1], reverse=True)
    if confusions:
        top_k = confusions[:12]
        fig_conf, ax_conf = plt.subplots(figsize=(9, max(4, int(len(top_k) * 0.38))))
        pair_labels = [c[0] for c in reversed(top_k)]
        pair_counts = [c[1] for c in reversed(top_k)]
        ax_conf.barh(pair_labels, pair_counts, color="#E11D48", edgecolor="none", height=0.65)
        ax_conf.set_xlabel("Misclassified Images Count", fontsize=10, fontweight="bold")
        ax_conf.set_title("Top Misclassification Pairs (True -> Predicted)", fontsize=12, fontweight="bold")
        ax_conf.grid(axis="x", alpha=0.3, linestyle="--")
        for idx, count in enumerate(pair_counts):
            ax_conf.text(count + max(pair_counts) * 0.01, idx, f"{count}", va="center", fontsize=9, fontweight="bold")
        plt.tight_layout()
        plt.savefig(ARTIFACTS_DIR / "top_confusion_pairs.png", dpi=150)
        plt.close(fig_conf)

    # 7. Metrics Payload JSON
    metrics_payload = {
        "summary": summary_metrics,
        "history": history,
        "fine_tune_start": fine_tune_start,
        "top_confusions": confusions[:10],
        "per_class": {
            name: {
                "precision": round(float(report_dict[name]["precision"]), 4),
                "recall": round(float(report_dict[name]["recall"]), 4),
                "f1": round(float(report_dict[name]["f1-score"]), 4),
                "support": int(report_dict[name]["support"]),
            }
            for name in class_names
        },
        "val_samples": int(len(y_true)),
    }
    with open(ARTIFACTS_DIR / "metrics.json", "w", encoding="utf-8") as f:
        json.dump(metrics_payload, f, indent=2)


def save_dataset_distribution(dataset_dir: Path, class_names: list[str]) -> None:
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    counts = []
    for name in class_names:
        c_dir = dataset_dir / name
        c_count = len([f for f in c_dir.iterdir() if f.is_file()]) if c_dir.is_dir() else 0
        counts.append((name.replace("___", " - ").replace("_", " "), c_count, "healthy" in name.lower()))

    counts.sort(key=lambda x: x[1])
    fig, ax = plt.subplots(figsize=(10, max(8, int(len(counts) * 0.32))))
    names = [c[0] for c in counts]
    vals = [c[1] for c in counts]
    bar_colors = ["#10B981" if c[2] else "#3B82F6" for c in counts]
    bars = ax.barh(names, vals, color=bar_colors, edgecolor="none", height=0.7)
    ax.set_xlabel("Number of Images", fontsize=11, fontweight="bold")
    ax.set_title(f"Dataset Distribution (Total: {sum(vals):,} Images across {len(counts)} Classes)", fontsize=13, fontweight="bold")
    ax.grid(axis="x", alpha=0.3, linestyle="--")
    for bar in bars:
        w = bar.get_width()
        ax.text(w + max(vals) * 0.01, bar.get_y() + bar.get_height() / 2, f"{w:,}", va="center", fontsize=8)
    plt.tight_layout()
    plt.savefig(ARTIFACTS_DIR / "dataset_distribution.png", dpi=150)
    plt.close(fig)


def resolve_torch_device(requested: str = "auto"):
    import torch

    req = (requested or "auto").strip().lower()
    if req == "cpu":
        return torch.device("cpu")
    if req == "cuda":
        if torch.cuda.is_available():
            return torch.device("cuda")
        print("Warning: CUDA requested but not available; falling back to CPU.")
        return torch.device("cpu")
    if req == "mps":
        if getattr(torch.backends, "mps", None) and torch.backends.mps.is_available():
            return torch.device("mps")
        print("Warning: MPS requested but not available; falling back to CPU.")
        return torch.device("cpu")
    if torch.cuda.is_available():
        return torch.device("cuda")
    if getattr(torch.backends, "mps", None) and torch.backends.mps.is_available():
        return torch.device("mps")
    return torch.device("cpu")


def train_pytorch(
    dataset_dir: Path,
    initial_epochs: int = 5,
    fine_tune_epochs: int = 5,
    batch_size: int = 32,
    max_per_class: int | None = None,
    device_arg: str = "auto",
) -> None:
    import torch
    import torch.nn as nn
    from torch.utils.data import DataLoader, Subset
    from torchvision import datasets, models, transforms

    torch.manual_seed(CONFIG["seed"])
    np.random.seed(CONFIG["seed"])

    device = resolve_torch_device(device_arg)
    print(f"Training with PyTorch {torch.__version__} on {device}")

    train_tfms = transforms.Compose([
        transforms.Resize(IMG_SIZE),
        transforms.RandomHorizontalFlip(),
        transforms.RandomVerticalFlip(),
        transforms.RandomRotation(15),
        transforms.ColorJitter(brightness=0.15, contrast=0.15),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
    ])
    val_tfms = transforms.Compose([
        transforms.Resize(IMG_SIZE),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
    ])

    base_ds = datasets.ImageFolder(dataset_dir)
    class_names = base_ds.classes
    num_classes = len(class_names)
    with open(CLASS_NAMES_PATH, "w", encoding="utf-8") as f:
        json.dump(class_names, f)
    print(f"Detected {num_classes} classes | Total images in source: {len(base_ds)}")
    save_dataset_distribution(dataset_dir, class_names)

    targets_arr = np.array(base_ds.targets)

    # Optional balanced subsampling per class (great for CPU or fast benchmarking)
    if max_per_class is not None and max_per_class > 0:
        filtered_indices = []
        for c in range(num_classes):
            c_indices = np.where(targets_arr == c)[0]
            if len(c_indices) > max_per_class:
                c_indices = np.random.choice(c_indices, max_per_class, replace=False)
            filtered_indices.extend(c_indices)
        selected_idx = np.array(filtered_indices)
        print(f"Subsampled {len(selected_idx)} total images (max {max_per_class} per class).")
    else:
        selected_idx = np.arange(len(targets_arr))

    sub_targets = targets_arr[selected_idx]
    splitter = StratifiedShuffleSplit(
        n_splits=1, test_size=CONFIG["validation_split"], random_state=CONFIG["seed"]
    )
    t_split, v_split = next(splitter.split(np.zeros(len(sub_targets)), sub_targets))
    train_idx = selected_idx[t_split]
    val_idx = selected_idx[v_split]

    print(f"Dataset split: {len(train_idx)} train images, {len(val_idx)} validation images")

    train_ds = Subset(datasets.ImageFolder(dataset_dir, transform=train_tfms), train_idx)
    val_ds = Subset(datasets.ImageFolder(dataset_dir, transform=val_tfms), val_idx)

    train_loader = DataLoader(train_ds, batch_size=batch_size, shuffle=True, num_workers=0)
    val_loader = DataLoader(val_ds, batch_size=batch_size, shuffle=False, num_workers=0)

    model = models.mobilenet_v2(weights=models.MobileNet_V2_Weights.DEFAULT)
    for param in model.features.parameters():
        param.requires_grad = False

    in_features = model.classifier[1].in_features
    model.classifier = nn.Sequential(
        nn.Dropout(0.3),
        nn.Linear(in_features, 256 if num_classes > 10 else 128),
        nn.ReLU(inplace=True),
        nn.Dropout(0.2),
        nn.Linear(256 if num_classes > 10 else 128, num_classes),
    )
    model = model.to(device)
    criterion = nn.CrossEntropyLoss()

    history = {"accuracy": [], "val_accuracy": [], "loss": [], "val_loss": []}
    best_val_acc = -1.0

    def run_epoch(loader, optimizer=None):
        is_train = optimizer is not None
        model.train() if is_train else model.eval()
        total_loss, correct, total = 0.0, 0, 0
        all_true, all_probs = [], []

        context = torch.enable_grad() if is_train else torch.no_grad()
        with context:
            for x, y in loader:
                x, y = x.to(device), y.to(device)
                if is_train:
                    optimizer.zero_grad()
                out = model(x)
                loss = criterion(out, y)
                if is_train:
                    loss.backward()
                    optimizer.step()

                total_loss += loss.item() * len(y)
                preds = out.argmax(dim=1)
                correct += (preds == y).sum().item()
                total += len(y)
                if not is_train:
                    all_true.extend(y.cpu().numpy())
                    all_probs.extend(torch.softmax(out, dim=1).cpu().numpy())

        return (
            total_loss / total,
            correct / total,
            np.array(all_true) if not is_train else None,
            np.array(all_probs) if not is_train else None,
        )

    # Phase 1: Train classification head
    print(f"\n--- Phase 1: Training Classification Head ({initial_epochs} epochs) ---")
    opt1 = torch.optim.Adam(model.classifier.parameters(), lr=1e-3)
    for ep in range(initial_epochs):
        tr_loss, tr_acc, _, _ = run_epoch(train_loader, opt1)
        va_loss, va_acc, _, _ = run_epoch(val_loader)
        history["loss"].append(tr_loss)
        history["accuracy"].append(tr_acc)
        history["val_loss"].append(va_loss)
        history["val_accuracy"].append(va_acc)
        print(
            f"Head Epoch {ep + 1}/{initial_epochs} - "
            f"loss: {tr_loss:.4f} - acc: {tr_acc:.4f} - val_loss: {va_loss:.4f} - val_acc: {va_acc:.4f}"
        )
        if va_acc > best_val_acc:
            best_val_acc = va_acc
            torch.save({"state_dict": model.state_dict(), "class_names": class_names}, PT_MODEL_PATH)

    # Phase 2: Fine-tuning top backbone layers
    if fine_tune_epochs > 0:
        print(f"\n--- Phase 2: Fine-Tuning Top Backbone Layers ({fine_tune_epochs} epochs) ---")
        for layer in list(model.features.children())[-4:]:
            for param in layer.parameters():
                param.requires_grad = True

        opt2 = torch.optim.Adam(
            filter(lambda p: p.requires_grad, model.parameters()), lr=1e-4
        )
        for ep in range(fine_tune_epochs):
            tr_loss, tr_acc, _, _ = run_epoch(train_loader, opt2)
            va_loss, va_acc, _, _ = run_epoch(val_loader)
            history["loss"].append(tr_loss)
            history["accuracy"].append(tr_acc)
            history["val_loss"].append(va_loss)
            history["val_accuracy"].append(va_acc)
            print(
                f"Fine-tune {ep + 1}/{fine_tune_epochs} - "
                f"loss: {tr_loss:.4f} - acc: {tr_acc:.4f} - val_loss: {va_loss:.4f} - val_acc: {va_acc:.4f}"
            )
            if va_acc > best_val_acc:
                best_val_acc = va_acc
                torch.save({"state_dict": model.state_dict(), "class_names": class_names}, PT_MODEL_PATH)

    ckpt = torch.load(PT_MODEL_PATH, map_location=device, weights_only=True)
    model.load_state_dict(ckpt["state_dict"])
    _, best_acc, y_true, y_probs = run_epoch(val_loader)
    print(f"\nBest validation accuracy: {best_acc * 100:.2f}% | Saved to {PT_MODEL_PATH}")
    save_evaluation_artifacts(
        y_true, y_probs, class_names, history, fine_tune_start=initial_epochs
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="Train MobileNetV2 on leaf disease dataset.")
    parser.add_argument(
        "--dataset",
        type=str,
        default=None,
        help="Path to dataset directory containing class subfolders (e.g. PlantVillage or BananaLSD/AugmentedSet).",
    )
    parser.add_argument("--epochs", type=int, default=5, help="Initial training epochs.")
    parser.add_argument("--fine-tune-epochs", type=int, default=5, help="Fine-tuning epochs.")
    parser.add_argument("--batch-size", type=int, default=32, help="Batch size.")
    parser.add_argument(
        "--max-samples-per-class",
        type=int,
        default=None,
        help="Optional max samples per class (useful for fast CPU training).",
    )
    parser.add_argument(
        "--device",
        choices=["auto", "cpu", "cuda", "mps"],
        default="auto",
        help="Compute device for training (auto, cpu, cuda, mps).",
    )
    args = parser.parse_args()

    if args.dataset:
        dataset_path = Path(args.dataset)
        if not dataset_path.is_absolute():
            dataset_path = BASE_DIR / dataset_path
    else:
        dataset_path = ensure_dataset()

    print(f"Dataset location: {dataset_path}")
    train_pytorch(
        dataset_dir=dataset_path,
        initial_epochs=args.epochs,
        fine_tune_epochs=args.fine_tune_epochs,
        batch_size=args.batch_size,
        max_per_class=args.max_samples_per_class,
        device_arg=args.device,
    )
    print("Training complete. Run 'run_app.bat' or refresh http://127.0.0.1:8000 to use the model.")


if __name__ == "__main__":
    main()
