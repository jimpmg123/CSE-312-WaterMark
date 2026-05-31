import os
from io import BytesIO

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel

from services.generation import generate_image, generation_status
from services.image_utils import image_to_png_bytes, load_image, prepare_for_watermark, validate_dimensions
from services.prompt_classifier import classify_prompt
from services.watermark import (
    embed_watermark,
    verify_watermark,
    watermark_debug_map,
    watermark_code_string,
)

load_dotenv()

app = FastAPI(title="Invisible Watermarking for AI-Generated Media Provenance")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=[
        "X-Watermark-Label",
        "X-Generation-Mode",
        "X-Generation-Info",
        "X-Preprocess-Mode",
        "X-Original-Size",
        "X-Processed-Size",
        "X-Preprocess-Changed",
        "X-Preprocess-Info",
    ],
)


class GenerateRequest(BaseModel):
    prompt: str
    width: int = 512
    height: int = 512


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok"}


@app.get("/api/generation/status")
def generation_readiness() -> dict:
    return generation_status()


@app.post("/api/generate")
def generate(request: GenerateRequest) -> Response:
    try:
        validate_dimensions(request.width, request.height)
        label = classify_prompt(request.prompt)
        image, generation_info = generate_image(request.prompt, request.width, request.height)
        watermarked = embed_watermark(image, label)
        headers = {
            "X-Watermark-Label": label,
            "X-Generation-Mode": generation_info.get("mode", "unknown"),
            "X-Generation-Info": generation_info.get("message", "generated"),
        }
        return Response(content=image_to_png_bytes(watermarked), media_type="image/png", headers=headers)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/embed")
async def embed(
    image: UploadFile = File(...),
    label: str = Form(...),
    preprocess_mode: str = Form("reject"),
) -> Response:
    if label not in {"PERSON", "NO_PERSON"}:
        raise HTTPException(status_code=400, detail="label must be PERSON or NO_PERSON")

    try:
        source = load_image(await image.read())
        prepared = prepare_for_watermark(source, preprocess_mode)
        watermarked = embed_watermark(prepared.image, label)
        return Response(
            content=image_to_png_bytes(watermarked),
            media_type="image/png",
            headers={
                "X-Watermark-Label": label,
                "X-Preprocess-Mode": prepared.mode,
                "X-Original-Size": f"{prepared.original_size[0]}x{prepared.original_size[1]}",
                "X-Processed-Size": f"{prepared.processed_size[0]}x{prepared.processed_size[1]}",
                "X-Preprocess-Changed": str(prepared.changed).lower(),
                "X-Preprocess-Info": prepared.info,
            },
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/verify")
async def verify(image: UploadFile = File(...)) -> dict:
    source = load_image(await image.read())
    result = verify_watermark(source)
    return {
        "status": result.status,
        "detected_label": result.detected_label,
        "person_similarity": result.person_similarity,
        "no_person_similarity": result.no_person_similarity,
        "confidence": result.confidence,
    }


@app.post("/api/debug/watermark-map")
async def debug_watermark_map(image: UploadFile = File(...), label: str = Form(...)) -> dict:
    try:
        source = load_image(await image.read())
        return watermark_debug_map(source, label)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/admin/watermark-codes")
def admin_watermark_codes() -> JSONResponse:
    if os.getenv("ADMIN_DEBUG", "false").lower() != "true":
        raise HTTPException(status_code=404, detail="Not found")

    return JSONResponse(
        {
            "PERSON": watermark_code_string("PERSON"),
            "NO_PERSON": watermark_code_string("NO_PERSON"),
        }
    )
