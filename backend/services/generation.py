import os
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

MODEL_ID = "runwayml/stable-diffusion-v1-5"
ADAPTER_ID = "latent-consistency/lcm-lora-sdv1-5"
DEFAULT_STEPS = 6
PROJECT_ROOT = Path(__file__).resolve().parents[2]


def generate_image(prompt: str, width: int, height: int) -> tuple[Image.Image, dict]:
    try:
        return _generate_with_diffusers(prompt, width, height)
    except Exception as exc:
        image = _mock_generate(prompt, width, height)
        return image, {
            "mode": "mock",
            "message": "Diffusers generation unavailable; used local placeholder generation.",
            "detail": str(exc),
        }


def generation_status() -> dict:
    try:
        import torch

        cuda_available = torch.cuda.is_available()
        gpu_name = torch.cuda.get_device_name(0) if cuda_available else None
        torch_version = torch.__version__
    except Exception as exc:
        return {
            "backend": "mock",
            "ready": False,
            "reason": f"torch unavailable: {exc}",
        }

    force_cpu = os.getenv("ALLOW_CPU_DIFFUSION", "false").lower() == "true"
    ready = cuda_available or force_cpu
    return {
        "backend": "diffusers" if ready else "mock",
        "ready": ready,
        "cuda_available": cuda_available,
        "gpu_name": gpu_name,
        "torch_version": torch_version,
        "model": MODEL_ID,
        "lora": ADAPTER_ID,
        "cache_dir": _cache_dir(),
        "reason": None if ready else "CUDA is not available; using mock generation fallback.",
    }


def _generate_with_diffusers(prompt: str, width: int, height: int) -> tuple[Image.Image, dict]:
    import torch

    if not torch.cuda.is_available() and os.getenv("ALLOW_CPU_DIFFUSION", "false").lower() != "true":
        raise RuntimeError("CUDA is not available; mock generation is active until GPU/CUDA is ready.")

    pipe = _load_pipeline()
    steps = int(os.getenv("DIFFUSION_STEPS", str(DEFAULT_STEPS)))
    image = pipe(
        prompt=prompt,
        width=width,
        height=height,
        num_inference_steps=steps,
        guidance_scale=1.0,
    ).images[0]
    return image.convert("RGB"), {"mode": "diffusers", "steps": steps, "model": MODEL_ID}


@lru_cache(maxsize=1)
def _load_pipeline():
    import torch
    from diffusers import DiffusionPipeline, LCMScheduler

    _configure_hf_cache_env()
    use_cuda = torch.cuda.is_available()
    dtype = torch.float16 if use_cuda else torch.float32
    variant = "fp16" if use_cuda else None
    device = "cuda" if use_cuda else "cpu"
    cache_dir = _cache_dir()
    local_only = os.getenv("HF_LOCAL_FILES_ONLY", "false").lower() == "true"

    pipe = DiffusionPipeline.from_pretrained(
        MODEL_ID,
        torch_dtype=dtype,
        variant=variant,
        use_safetensors=True,
        safety_checker=None,
        requires_safety_checker=False,
        cache_dir=cache_dir,
        local_files_only=local_only,
    )
    pipe.scheduler = LCMScheduler.from_config(pipe.scheduler.config)
    pipe.load_lora_weights(ADAPTER_ID, cache_dir=cache_dir, local_files_only=local_only)
    pipe.fuse_lora()

    if use_cuda:
        pipe.enable_attention_slicing()
    return pipe.to(device)


def _cache_dir() -> str | None:
    configured = os.getenv("HUGGINGFACE_HUB_CACHE")
    if configured:
        return str(_resolve_project_path(configured))

    hf_home = os.getenv("HF_HOME")
    if hf_home:
        return str(_resolve_project_path(hf_home) / "hub")

    return str(PROJECT_ROOT / "hf-cache" / "hub")


def _configure_hf_cache_env() -> None:
    hf_home = _resolve_project_path(os.getenv("HF_HOME", "hf-cache"))
    hub_cache = _resolve_project_path(os.getenv("HUGGINGFACE_HUB_CACHE", str(hf_home / "hub")))
    transformers_cache = _resolve_project_path(
        os.getenv("TRANSFORMERS_CACHE", str(hf_home / "transformers"))
    )
    os.environ["HF_HOME"] = str(hf_home)
    os.environ["HUGGINGFACE_HUB_CACHE"] = str(hub_cache)
    os.environ["TRANSFORMERS_CACHE"] = str(transformers_cache)


def _resolve_project_path(value: str) -> Path:
    path = Path(value)
    if path.is_absolute():
        return path
    return PROJECT_ROOT / path


def _mock_generate(prompt: str, width: int, height: int) -> Image.Image:
    image = Image.new("RGB", (width, height), (236, 238, 235))
    draw = ImageDraw.Draw(image)

    for y in range(height):
        shade = int(220 - (y / max(height, 1)) * 45)
        draw.line([(0, y), (width, y)], fill=(shade, shade + 8, shade + 12))

    title = "Mock generated image"
    body = prompt.strip()[:180] or "No prompt"
    font = ImageFont.load_default()
    draw.rectangle((24, 24, width - 24, min(height - 24, 150)), fill=(255, 255, 255))
    draw.text((40, 42), title, fill=(26, 40, 52), font=font)
    draw.text((40, 72), body, fill=(45, 58, 67), font=font)
    draw.text((40, 112), f"{width} x {height}", fill=(84, 98, 106), font=font)
    return image
