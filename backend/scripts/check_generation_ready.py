import os
import sys
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

load_dotenv(ROOT / ".env")

from services.generation import generation_status  # noqa: E402


def main() -> int:
    status = generation_status()
    print("Generation readiness")
    for key, value in status.items():
        print(f"- {key}: {value}")

    if not status.get("cuda_available"):
        print("\nCUDA is not available in this Python environment.")
        print("After connecting the eGPU, install a CUDA-enabled PyTorch build and rerun this script.")
        return 1

    os.environ.setdefault("HF_LOCAL_FILES_ONLY", "true")
    try:
        from services.generation import _load_pipeline

        _load_pipeline()
        print("\nLocal Stable Diffusion 1.5 + LCM LoRA pipeline loaded successfully.")
        return 0
    except Exception as exc:
        print("\nCUDA is available, but the diffusion pipeline did not load.")
        print(f"{type(exc).__name__}: {exc}")
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
