from pathlib import Path
import sys

from dotenv import load_dotenv
from huggingface_hub import snapshot_download

ROOT = Path(__file__).resolve().parents[1]
PROJECT_ROOT = ROOT.parent
sys.path.insert(0, str(ROOT))
load_dotenv(ROOT / ".env")
from services.generation import _cache_dir, _configure_hf_cache_env  # noqa: E402

SD15_PATTERNS = [
    "model_index.json",
    "scheduler/scheduler_config.json",
    "tokenizer/*",
    "text_encoder/config.json",
    "text_encoder/model.fp16.safetensors",
    "unet/config.json",
    "unet/diffusion_pytorch_model.fp16.safetensors",
    "vae/config.json",
    "vae/diffusion_pytorch_model.fp16.safetensors",
    "feature_extractor/preprocessor_config.json",
]


def main() -> None:
    _configure_hf_cache_env()
    cache_dir = _cache_dir()
    print("Downloading Stable Diffusion 1.5 fp16 files...")
    print(
        snapshot_download(
            repo_id="runwayml/stable-diffusion-v1-5",
            cache_dir=cache_dir,
            allow_patterns=SD15_PATTERNS,
            max_workers=1,
        )
    )
    print("Downloading LCM LoRA...")
    print(
        snapshot_download(
            repo_id="latent-consistency/lcm-lora-sdv1-5",
            cache_dir=cache_dir,
            max_workers=1,
        )
    )


if __name__ == "__main__":
    main()
