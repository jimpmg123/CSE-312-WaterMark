import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { downloadBlob, generateWatermarkedImage, GeneratedImageResult } from "../api";
import DebugPanel from "../components/DebugPanel";
import ImagePreview from "../components/ImagePreview";
import ResultCard from "../components/ResultCard";

const MULTIPLE_ERROR =
  "Invalid image size. For watermark integrity, width and height must be multiples of 8.";

export default function GeneratePage() {
  const [prompt, setPrompt] = useState("A portrait of a researcher in a lab");
  const [width, setWidth] = useState(512);
  const [height, setHeight] = useState(512);
  const [result, setResult] = useState<GeneratedImageResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const sizeInvalid = width % 8 !== 0 || height % 8 !== 0;

  async function onGenerate() {
    setError("");
    if (sizeInvalid) {
      setError(MULTIPLE_ERROR);
      return;
    }
    setLoading(true);
    try {
      setResult(await generateWatermarkedImage(prompt, width, height));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Generation failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page-grid">
      <section className="panel">
        <div className="page-heading">
          <p>Generate & Watermark</p>
          <h1>Trusted pipeline image generation</h1>
        </div>

        <label>
          Prompt
          <textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} rows={6} />
        </label>

        <div className="two-column">
          <label>
            Width
            <input
              type="number"
              min={256}
              max={1024}
              step={8}
              value={width}
              onChange={(event) => setWidth(Number(event.target.value))}
            />
          </label>
          <label>
            Height
            <input
              type="number"
              min={256}
              max={1024}
              step={8}
              value={height}
              onChange={(event) => setHeight(Number(event.target.value))}
            />
          </label>
        </div>

        {error && <div className="error">{error}</div>}

        <button className="primary-button" onClick={onGenerate} disabled={loading} type="button">
          {loading ? <Loader2 className="spin" size={18} /> : null}
          Generate
        </button>
      </section>

      <section className="panel">
        <ImagePreview src={result?.imageUrl} alt="Generated watermarked result" />
        {result && (
          <ResultCard title="Watermark Result">
            <dl className="metrics">
              <div>
                <dt>Selected label</dt>
                <dd>{result.selectedLabel}</dd>
              </div>
              <div>
                <dt>Generation mode</dt>
                <dd>{result.generationMode}</dd>
              </div>
            </dl>
            <p className="muted">{result.info}</p>
            <button
              className="secondary-button"
              onClick={() => downloadBlob(result.blob, `generated-${result.selectedLabel}.png`)}
              type="button"
            >
              <Download size={18} />
              Download
            </button>
            <DebugPanel image={result.blob} label={result.selectedLabel} />
          </ResultCard>
        )}
      </section>
    </div>
  );
}
