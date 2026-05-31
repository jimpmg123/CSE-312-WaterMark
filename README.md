# Invisible Watermarking for AI-Generated Media Provenance

CSE 312 full-stack prototype for a moderation-style provenance demo. The app generates or accepts images, embeds a DCT-based invisible watermark, and verifies whether an uploaded image contains one of the expected project watermarks.

This is not a universal AI detector. It only verifies whether an image appears to have passed through this trusted watermarking pipeline.

## Structure

```text
backend/
  main.py
  services/
    generation.py
    prompt_classifier.py
    watermark.py
    image_utils.py
  requirements.txt
  .env.example
frontend/
  src/
    App.tsx
    pages/
    components/
    api.ts
  package.json
```

## 받은 폴더 실행 순서

필요한 프로그램:

```text
Python 3.10+
Node.js 18+
PowerShell 또는 다른 터미널
```

받은 `Watermark` 폴더에서 터미널 창을 2개 엽니다.

첫 번째 터미널에서 백엔드를 실행합니다:

```bash
cd backend
python -m pip install -r requirements.txt
copy .env.example .env
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

두 번째 터미널에서 프론트엔드를 실행합니다:

```bash
cd frontend
npm install
npm run dev -- --host 127.0.0.1 --port 5174
```

브라우저에서 아래 주소를 엽니다:

```text
http://127.0.0.1:5174
```

백엔드가 정상 실행 중인지 확인하려면 아래 주소를 엽니다:

```text
http://127.0.0.1:8000/api/health
```

Mock mode만 사용할 경우에는 위의 백엔드/프론트엔드 실행만 하면 됩니다. Stable Diffusion 모델을 따로 다운로드하지 않아도 됩니다.

Stable Diffusion을 사용할 수 없는 환경에서는 Generate 기능이 자동으로 mock generation으로 동작합니다. 그래도 Manual Embed와 Verify 기능은 정상적으로 사용할 수 있습니다.

실제 Stable Diffusion 생성을 테스트하고 싶다면 모델을 별도로 다운로드해야 합니다:

```bash
cd backend
python scripts/download_models.py
```

그 다음 GPU/CUDA 환경이 준비되어 있는지 확인합니다:

```bash
python scripts/check_generation_ready.py
```

`cuda_available: True`가 나오고 pipeline load가 성공하면 Generate 기능이 mock이 아니라 Stable Diffusion 1.5 + LCM LoRA를 사용합니다.

## Backend Notes

The backend reads environment settings from `backend/.env`. Set `WATERMARK_SECRET_KEY` there. Set `ADMIN_DEBUG=true` only when you want `/api/admin/watermark-codes` to expose the generated 128-bit PERSON and NO_PERSON codes.

Model/cache files can be kept off the system drive by setting:

```bash
HF_HOME=hf-cache
HUGGINGFACE_HUB_CACHE=hf-cache\hub
TRANSFORMERS_CACHE=hf-cache\transformers
```

Relative cache paths are resolved from the project root, so the whole `Watermark` folder can be moved to another drive without editing `.env`.

Stable Diffusion 1.5 + LCM LoRA is attempted through `diffusers`. If the model stack is unavailable locally, `/api/generate` falls back to a mock placeholder image and still applies the selected watermark.

Check generation readiness:

```bash
cd backend
python scripts/check_generation_ready.py
```

When an NVIDIA eGPU and CUDA-enabled PyTorch are available, this should report `cuda_available: True` and successfully load the local Stable Diffusion 1.5 + LCM LoRA pipeline. The API also exposes `GET /api/generation/status`.

To refresh the model cache:

```bash
cd backend
python scripts/download_models.py
```

## Stable Diffusion / GPU Mode

Mock mode works without a GPU. Real Stable Diffusion generation requires:

```text
NVIDIA GPU or eGPU
NVIDIA driver
CUDA-enabled PyTorch
Stable Diffusion cache in hf-cache, or internet access to download it
```

Check readiness:

```bash
cd backend
python scripts/check_generation_ready.py
```

If it prints `cuda_available: True` and the local pipeline loads successfully, `/api/generate` will use Stable Diffusion 1.5 + LCM LoRA instead of mock generation.

## Verification Notes

The backend converts images to YCrCb, embeds in the luminance channel, uses 8 x 8 DCT blocks, and encodes bits through the `[3, 2]` and `[2, 3]` coefficient pair. It compares extracted repeated bits against deterministic 128-bit SHA-256-derived PERSON and NO_PERSON codes using similarity thresholds.
