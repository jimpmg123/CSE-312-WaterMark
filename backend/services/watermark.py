import hashlib
import os
from io import BytesIO
from dataclasses import dataclass

import cv2
import numpy as np
from PIL import Image, ImageDraw

WATERMARK_BITS = 128
COEFF_A = (3, 2)
COEFF_B = (2, 3)
DEFAULT_STRENGTH = 10.0
DETECTED_THRESHOLD = 0.75
LOW_CONFIDENCE_THRESHOLD = 0.55


@dataclass(frozen=True)
class VerificationResult:
    status: str
    detected_label: str | None
    person_similarity: float
    no_person_similarity: float
    confidence: float


def get_secret_key() -> str:
    return os.getenv("WATERMARK_SECRET_KEY", "dev-demo-secret-change-me")


def watermark_code(label: str, secret_key: str | None = None) -> list[int]:
    if label not in {"PERSON", "NO_PERSON"}:
        raise ValueError("label must be PERSON or NO_PERSON")

    secret = secret_key or get_secret_key()
    digest = hashlib.sha256(f"{secret}:{label}".encode("utf-8")).digest()
    bits: list[int] = []
    for byte in digest:
        for shift in range(7, -1, -1):
            bits.append((byte >> shift) & 1)
            if len(bits) == WATERMARK_BITS:
                return bits
    return bits


def watermark_code_string(label: str) -> str:
    return "".join(str(bit) for bit in watermark_code(label))


def _block_order(width: int, height: int, secret_key: str) -> np.ndarray:
    blocks_x = width // 8
    blocks_y = height // 8
    count = blocks_x * blocks_y
    seed_material = hashlib.sha256(
        f"{secret_key}:block-order:{width}x{height}".encode("utf-8")
    ).digest()
    seed = int.from_bytes(seed_material[:8], "big", signed=False)
    rng = np.random.default_rng(seed)
    return rng.permutation(count)


def _index_to_block(index: int, width: int) -> tuple[int, int]:
    blocks_x = width // 8
    row = index // blocks_x
    col = index % blocks_x
    return row * 8, col * 8


def _enforce_bit(block_dct: np.ndarray, bit: int, strength: float) -> None:
    a_y, a_x = COEFF_A
    b_y, b_x = COEFF_B
    c1 = block_dct[a_y, a_x]
    c2 = block_dct[b_y, b_x]

    if bit == 1 and c1 <= c2 + strength:
        midpoint = (c1 + c2) / 2.0
        block_dct[a_y, a_x] = midpoint + strength / 2.0
        block_dct[b_y, b_x] = midpoint - strength / 2.0
    elif bit == 0 and c2 <= c1 + strength:
        midpoint = (c1 + c2) / 2.0
        block_dct[a_y, a_x] = midpoint - strength / 2.0
        block_dct[b_y, b_x] = midpoint + strength / 2.0


def embed_watermark(image: Image.Image, label: str, strength: float = DEFAULT_STRENGTH) -> Image.Image:
    if image.width % 8 != 0 or image.height % 8 != 0:
        raise ValueError(
            "Invalid image size. For watermark integrity, width and height must be multiples of 8."
        )

    rgb = image.convert("RGB")
    ycrcb = cv2.cvtColor(np.array(rgb), cv2.COLOR_RGB2YCrCb).astype(np.float32)
    y_channel = ycrcb[:, :, 0]
    bits = watermark_code(label)
    order = _block_order(rgb.width, rgb.height, get_secret_key())

    for position, block_index in enumerate(order):
        bit = bits[position % WATERMARK_BITS]
        y, x = _index_to_block(int(block_index), rgb.width)
        block = y_channel[y : y + 8, x : x + 8] - 128.0
        dct_block = cv2.dct(block)
        _enforce_bit(dct_block, bit, strength)
        y_channel[y : y + 8, x : x + 8] = cv2.idct(dct_block) + 128.0

    ycrcb[:, :, 0] = np.clip(y_channel, 0, 255)
    watermarked = cv2.cvtColor(ycrcb.astype(np.uint8), cv2.COLOR_YCrCb2RGB)
    return Image.fromarray(watermarked, mode="RGB")


def _extract_repeated_bits(image: Image.Image) -> list[list[int]]:
    rgb = image.convert("RGB")
    usable_width = (rgb.width // 8) * 8
    usable_height = (rgb.height // 8) * 8
    if usable_width < 8 or usable_height < 8:
        return []

    cropped = rgb.crop((0, 0, usable_width, usable_height))
    ycrcb = cv2.cvtColor(np.array(cropped), cv2.COLOR_RGB2YCrCb).astype(np.float32)
    y_channel = ycrcb[:, :, 0]
    order = _block_order(usable_width, usable_height, get_secret_key())
    copies = [[] for _ in range(WATERMARK_BITS)]

    for position, block_index in enumerate(order):
        y, x = _index_to_block(int(block_index), usable_width)
        block = y_channel[y : y + 8, x : x + 8] - 128.0
        dct_block = cv2.dct(block)
        bit = 1 if dct_block[COEFF_A] > dct_block[COEFF_B] else 0
        copies[position % WATERMARK_BITS].append(bit)

    return copies


def _majority_bits(copies: list[list[int]]) -> list[int]:
    bits = []
    for observed in copies:
        if not observed:
            bits.append(0)
            continue
        bits.append(1 if sum(observed) >= len(observed) / 2 else 0)
    return bits


def _similarity(extracted: list[int], expected: list[int]) -> float:
    if not extracted:
        return 0.0
    matches = sum(1 for got, want in zip(extracted, expected) if got == want)
    return matches / len(expected)


def verify_watermark(image: Image.Image) -> VerificationResult:
    extracted = _majority_bits(_extract_repeated_bits(image))
    person_similarity = _similarity(extracted, watermark_code("PERSON"))
    no_person_similarity = _similarity(extracted, watermark_code("NO_PERSON"))

    if person_similarity >= no_person_similarity:
        best_label = "PERSON"
        best_score = person_similarity
    else:
        best_label = "NO_PERSON"
        best_score = no_person_similarity

    if best_score >= DETECTED_THRESHOLD:
        status = (
            "Detected: Person Watermark"
            if best_label == "PERSON"
            else "Detected: No-Person Watermark"
        )
        detected_label: str | None = best_label
    elif best_score >= LOW_CONFIDENCE_THRESHOLD:
        status = "Low confidence / damaged watermark"
        detected_label = best_label
    else:
        status = "No valid watermark found"
        detected_label = None

    return VerificationResult(
        status=status,
        detected_label=detected_label,
        person_similarity=round(person_similarity, 4),
        no_person_similarity=round(no_person_similarity, 4),
        confidence=round(best_score, 4),
    )


def watermark_debug_map(image: Image.Image, label: str) -> dict:
    if label not in {"PERSON", "NO_PERSON"}:
        raise ValueError("label must be PERSON or NO_PERSON")

    rgb = image.convert("RGB")
    usable_width = (rgb.width // 8) * 8
    usable_height = (rgb.height // 8) * 8
    if usable_width < 8 or usable_height < 8:
        raise ValueError("Image is too small for 8 x 8 DCT block analysis.")

    cropped = rgb.crop((0, 0, usable_width, usable_height))
    bits = watermark_code(label)
    order = _block_order(usable_width, usable_height, get_secret_key())
    blocks_x = usable_width // 8
    blocks_y = usable_height // 8
    block_count = blocks_x * blocks_y

    overlay = cropped.convert("RGBA")
    mask = Image.new("RGBA", overlay.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(mask)

    first_blocks = []
    for position, block_index in enumerate(order):
        bit = bits[position % WATERMARK_BITS]
        y, x = _index_to_block(int(block_index), usable_width)
        color = (34, 132, 92, 78) if bit == 1 else (221, 124, 56, 78)
        draw.rectangle((x, y, x + 7, y + 7), fill=color)
        if position < 16:
            first_blocks.append(
                {
                    "order": position + 1,
                    "block_x": x // 8,
                    "block_y": y // 8,
                    "payload_bit_index": position % WATERMARK_BITS,
                    "bit": bit,
                }
            )

    grid = ImageDraw.Draw(mask)
    grid_color = (255, 255, 255, 38)
    for x in range(0, usable_width + 1, 8):
        grid.line((x, 0, x, usable_height), fill=grid_color)
    for y in range(0, usable_height + 1, 8):
        grid.line((0, y, usable_width, y), fill=grid_color)

    overlay = Image.alpha_composite(overlay, mask)
    grayscale = cropped.convert("L").convert("RGB")

    return {
        "label": label,
        "width": usable_width,
        "height": usable_height,
        "block_size": 8,
        "blocks_x": blocks_x,
        "blocks_y": blocks_y,
        "block_count": block_count,
        "coefficient_pair": {"c1": list(COEFF_A), "c2": list(COEFF_B)},
        "strength": DEFAULT_STRENGTH,
        "payload_bits": WATERMARK_BITS,
        "repetitions_per_bit": round(block_count / WATERMARK_BITS, 2),
        "code_prefix": watermark_code_string(label)[:32],
        "first_blocks": first_blocks,
        "overlay_image": _png_data_url(overlay.convert("RGB")),
        "luminance_image": _png_data_url(grayscale),
    }


def _png_data_url(image: Image.Image) -> str:
    output = BytesIO()
    image.save(output, format="PNG")
    import base64

    encoded = base64.b64encode(output.getvalue()).decode("ascii")
    return f"data:image/png;base64,{encoded}"
