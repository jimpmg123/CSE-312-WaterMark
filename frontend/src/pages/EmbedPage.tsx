import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { downloadBlob, embedWatermark, GeneratedImageResult, PreprocessMode, WatermarkLabel } from "../api";
import DebugPanel from "../components/DebugPanel";
import FileUpload from "../components/FileUpload";
import ImagePreview from "../components/ImagePreview";
import ResultCard from "../components/ResultCard";

export default function EmbedPage() {
  const [file, setFile] = useState<File | null>(null);
  const [label, setLabel] = useState<WatermarkLabel>("PERSON");
  const [preprocessMode, setPreprocessMode] = useState<PreprocessMode>("reject");
  const [preview, setPreview] = useState("");
  const [result, setResult] = useState<GeneratedImageResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function onFileChange(nextFile: File | null) {
    setFile(nextFile);
    setResult(null);
    setPreview(nextFile ? URL.createObjectURL(nextFile) : "");
  }

  async function onEmbed() {
    if (!file) {
      setError("Choose an image first.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      setResult(await embedWatermark(file, label, preprocessMode));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Embedding failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page-grid">
      <section className="panel">
        <div className="page-heading">
          <p>Manual Embed</p>
          <h1>Apply a known provenance watermark</h1>
        </div>

        <FileUpload label="Image upload" file={file} onChange={onFileChange} />

        <label>
          Watermark type
          <select value={label} onChange={(event) => setLabel(event.target.value as WatermarkLabel)}>
            <option value="PERSON">PERSON</option>
            <option value="NO_PERSON">NO_PERSON</option>
          </select>
        </label>

        <label>
          Size handling for non-8-multiple images
          <select
            value={preprocessMode}
            onChange={(event) => setPreprocessMode(event.target.value as PreprocessMode)}
          >
            <option value="reject">Fail if invalid</option>
            <option value="edge_pad">Edge padding</option>
            <option value="center_crop">Center crop</option>
            <option value="nearest_resize">Nearest resize</option>
          </select>
        </label>

        {error && <div className="error">{error}</div>}

        <button className="primary-button" onClick={onEmbed} disabled={loading} type="button">
          {loading ? <Loader2 className="spin" size={18} /> : null}
          Embed
        </button>
      </section>

      <section className="panel">
        <div className="split-preview">
          <ImagePreview src={preview} alt="Uploaded source" />
          <ImagePreview src={result?.imageUrl} alt="Watermarked output" />
        </div>
        {result && (
          <ResultCard title="Embedded Output">
            <p className="muted">Applied label: {result.selectedLabel}</p>
            {result.preprocess && (
              <dl className="metrics">
                <div>
                  <dt>Size handling</dt>
                  <dd>{result.preprocess.mode}</dd>
                </div>
                <div>
                  <dt>Changed</dt>
                  <dd>{result.preprocess.changed ? "Yes" : "No"}</dd>
                </div>
                <div>
                  <dt>Original size</dt>
                  <dd>{result.preprocess.originalSize}</dd>
                </div>
                <div>
                  <dt>Processed size</dt>
                  <dd>{result.preprocess.processedSize}</dd>
                </div>
              </dl>
            )}
            {result.preprocess?.info && <p className="muted">{result.preprocess.info}</p>}
            <button
              className="secondary-button"
              onClick={() => downloadBlob(result.blob, `manual-${result.selectedLabel}.png`)}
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
