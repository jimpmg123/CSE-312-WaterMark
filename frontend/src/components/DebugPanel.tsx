import { useState } from "react";
import { ChevronDown, ChevronUp, Loader2 } from "lucide-react";
import { getWatermarkDebug, WatermarkDebug, WatermarkLabel } from "../api";

type DebugPanelProps = {
  image?: Blob | null;
  label?: WatermarkLabel | null;
};

export default function DebugPanel({ image, label }: DebugPanelProps) {
  const [open, setOpen] = useState(false);
  const [debug, setDebug] = useState<WatermarkDebug | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function toggle() {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (!nextOpen || debug || !image || !label) {
      return;
    }

    setLoading(true);
    setError("");
    try {
      setDebug(await getWatermarkDebug(image, label));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load debug view");
    } finally {
      setLoading(false);
    }
  }

  if (!image || !label) {
    return null;
  }

  return (
    <div className="debug-panel">
      <button className="debug-toggle" onClick={toggle} type="button">
        {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        중간 과정 보기
      </button>

      {open && (
        <div className="debug-content">
          {loading && (
            <div className="debug-loading">
              <Loader2 className="spin" size={18} />
              분석 이미지 생성 중
            </div>
          )}
          {error && <div className="error">{error}</div>}
          {debug && (
            <>
              <div className="debug-images">
                <figure>
                  <img src={debug.luminance_image} alt="Luminance channel preview" />
                  <figcaption>Luminance channel used for DCT</figcaption>
                </figure>
                <figure>
                  <img src={debug.overlay_image} alt="Watermark block overlay" />
                  <figcaption>8 x 8 block map: green = bit 1, orange = bit 0</figcaption>
                </figure>
              </div>

              <dl className="metrics debug-metrics">
                <div>
                  <dt>Image grid</dt>
                  <dd>
                    {debug.blocks_x} x {debug.blocks_y}
                  </dd>
                </div>
                <div>
                  <dt>Total DCT blocks</dt>
                  <dd>{debug.block_count}</dd>
                </div>
                <div>
                  <dt>Payload</dt>
                  <dd>{debug.payload_bits} bits</dd>
                </div>
                <div>
                  <dt>Repeats per bit</dt>
                  <dd>{debug.repetitions_per_bit}</dd>
                </div>
                <div>
                  <dt>Coefficient pair</dt>
                  <dd>
                    [{debug.coefficient_pair.c1.join(", ")}] / [
                    {debug.coefficient_pair.c2.join(", ")}]
                  </dd>
                </div>
                <div>
                  <dt>Strength</dt>
                  <dd>{debug.strength}</dd>
                </div>
              </dl>

              <div className="code-preview">
                <span>128-bit code prefix</span>
                <code>{debug.code_prefix}...</code>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
