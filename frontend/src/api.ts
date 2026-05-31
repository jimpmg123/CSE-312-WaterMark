const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

export type WatermarkLabel = "PERSON" | "NO_PERSON";
export type PreprocessMode = "reject" | "edge_pad" | "center_crop" | "nearest_resize";

export type GeneratedImageResult = {
  imageUrl: string;
  blob: Blob;
  selectedLabel: WatermarkLabel;
  generationMode: string;
  info: string;
  preprocess?: {
    mode: PreprocessMode;
    originalSize: string;
    processedSize: string;
    changed: boolean;
    info: string;
  };
};

export type VerifyResult = {
  status: string;
  detected_label: WatermarkLabel | null;
  person_similarity: number;
  no_person_similarity: number;
  confidence: number;
};

export type WatermarkDebug = {
  label: WatermarkLabel;
  width: number;
  height: number;
  block_size: number;
  blocks_x: number;
  blocks_y: number;
  block_count: number;
  coefficient_pair: { c1: number[]; c2: number[] };
  strength: number;
  payload_bits: number;
  repetitions_per_bit: number;
  code_prefix: string;
  first_blocks: Array<{
    order: number;
    block_x: number;
    block_y: number;
    payload_bit_index: number;
    bit: number;
  }>;
  overlay_image: string;
  luminance_image: string;
};

async function parseError(response: Response): Promise<string> {
  try {
    const body = await response.json();
    return body.detail ?? "Request failed";
  } catch {
    return "Request failed";
  }
}

export async function generateWatermarkedImage(
  prompt: string,
  width: number,
  height: number,
): Promise<GeneratedImageResult> {
  const response = await fetch(`${API_BASE}/api/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, width, height }),
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  const blob = await response.blob();
  return {
    imageUrl: URL.createObjectURL(blob),
    blob,
    selectedLabel: (response.headers.get("X-Watermark-Label") ?? "NO_PERSON") as WatermarkLabel,
    generationMode: response.headers.get("X-Generation-Mode") ?? "unknown",
    info: response.headers.get("X-Generation-Info") ?? "",
  };
}

export async function embedWatermark(
  file: File,
  label: WatermarkLabel,
  preprocessMode: PreprocessMode,
): Promise<GeneratedImageResult> {
  const formData = new FormData();
  formData.append("image", file);
  formData.append("label", label);
  formData.append("preprocess_mode", preprocessMode);

  const response = await fetch(`${API_BASE}/api/embed`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  const blob = await response.blob();
  return {
    imageUrl: URL.createObjectURL(blob),
    blob,
    selectedLabel: (response.headers.get("X-Watermark-Label") ?? label) as WatermarkLabel,
    generationMode: "manual",
    info: "Watermark embedded",
    preprocess: {
      mode: (response.headers.get("X-Preprocess-Mode") ?? preprocessMode) as PreprocessMode,
      originalSize: response.headers.get("X-Original-Size") ?? "unknown",
      processedSize: response.headers.get("X-Processed-Size") ?? "unknown",
      changed: response.headers.get("X-Preprocess-Changed") === "true",
      info: response.headers.get("X-Preprocess-Info") ?? "",
    },
  };
}

export async function verifyWatermark(file: File): Promise<VerifyResult> {
  const formData = new FormData();
  formData.append("image", file);

  const response = await fetch(`${API_BASE}/api/verify`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  return response.json();
}

export async function getWatermarkDebug(image: Blob, label: WatermarkLabel): Promise<WatermarkDebug> {
  const formData = new FormData();
  formData.append("image", image, "debug-image.png");
  formData.append("label", label);

  const response = await fetch(`${API_BASE}/api/debug/watermark-map`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  return response.json();
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
