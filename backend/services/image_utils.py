from io import BytesIO
from dataclasses import dataclass

import numpy as np
from PIL import Image, ImageOps

MULTIPLE_ERROR = "Invalid image size. For watermark integrity, width and height must be multiples of 8."


@dataclass(frozen=True)
class PreprocessResult:
    image: Image.Image
    mode: str
    original_size: tuple[int, int]
    processed_size: tuple[int, int]
    changed: bool
    info: str


def load_image(data: bytes) -> Image.Image:
    image = Image.open(BytesIO(data))
    return ImageOps.exif_transpose(image).convert("RGB")


def image_to_png_bytes(image: Image.Image) -> bytes:
    output = BytesIO()
    image.save(output, format="PNG")
    return output.getvalue()


def validate_dimensions(width: int, height: int) -> None:
    if width < 256 or width > 1024 or height < 256 or height > 1024:
        raise ValueError("Image size must be between 256 and 1024 pixels.")
    if width % 8 != 0 or height % 8 != 0:
        raise ValueError(MULTIPLE_ERROR)


def prepare_for_watermark(image: Image.Image, mode: str) -> PreprocessResult:
    normalized_mode = mode.lower()
    if normalized_mode not in {"reject", "edge_pad", "center_crop", "nearest_resize"}:
        raise ValueError("preprocess_mode must be reject, edge_pad, center_crop, or nearest_resize")

    rgb = image.convert("RGB")
    original_size = (rgb.width, rgb.height)
    if rgb.width % 8 == 0 and rgb.height % 8 == 0:
        return PreprocessResult(
            image=rgb,
            mode=normalized_mode,
            original_size=original_size,
            processed_size=original_size,
            changed=False,
            info="Input dimensions already align to 8 x 8 DCT blocks.",
        )

    if normalized_mode == "reject":
        raise ValueError(MULTIPLE_ERROR)

    if normalized_mode == "edge_pad":
        processed = _edge_pad_to_multiple_of_8(rgb)
        info = "Extended right/bottom edges using edge pixels until dimensions became multiples of 8."
    elif normalized_mode == "center_crop":
        processed = _center_crop_to_multiple_of_8(rgb)
        info = "Cropped equally from the center to the nearest lower multiples of 8."
    else:
        processed = _resize_to_nearest_multiple_of_8(rgb)
        info = "Resized the full image to the nearest dimensions that are multiples of 8."

    return PreprocessResult(
        image=processed,
        mode=normalized_mode,
        original_size=original_size,
        processed_size=(processed.width, processed.height),
        changed=True,
        info=info,
    )


def _ceil_multiple_of_8(value: int) -> int:
    return max(8, ((value + 7) // 8) * 8)


def _floor_multiple_of_8(value: int) -> int:
    return max(8, (value // 8) * 8)


def _nearest_multiple_of_8(value: int) -> int:
    lower = _floor_multiple_of_8(value)
    upper = _ceil_multiple_of_8(value)
    return lower if value - lower <= upper - value else upper


def _edge_pad_to_multiple_of_8(image: Image.Image) -> Image.Image:
    target_width = _ceil_multiple_of_8(image.width)
    target_height = _ceil_multiple_of_8(image.height)
    array = np.array(image)
    padded = np.pad(
        array,
        ((0, target_height - image.height), (0, target_width - image.width), (0, 0)),
        mode="edge",
    )
    return Image.fromarray(padded.astype(np.uint8), mode="RGB")


def _center_crop_to_multiple_of_8(image: Image.Image) -> Image.Image:
    target_width = _floor_multiple_of_8(image.width)
    target_height = _floor_multiple_of_8(image.height)
    left = (image.width - target_width) // 2
    top = (image.height - target_height) // 2
    return image.crop((left, top, left + target_width, top + target_height))


def _resize_to_nearest_multiple_of_8(image: Image.Image) -> Image.Image:
    target_width = _nearest_multiple_of_8(image.width)
    target_height = _nearest_multiple_of_8(image.height)
    return image.resize((target_width, target_height), Image.Resampling.LANCZOS)
