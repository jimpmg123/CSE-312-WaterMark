import { useState } from "react";
import { Loader2 } from "lucide-react";
import { verifyWatermark, VerifyResult } from "../api";
import DebugPanel from "../components/DebugPanel";
import FileUpload from "../components/FileUpload";
import ImagePreview from "../components/ImagePreview";
import ResultCard from "../components/ResultCard";

export default function VerifyPage() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function onFileChange(nextFile: File | null) {
    setFile(nextFile);
    setResult(null);
    setPreview(nextFile ? URL.createObjectURL(nextFile) : "");
  }

  async function onVerify() {
    if (!file) {
      setError("Choose an image first.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      setResult(await verifyWatermark(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page-grid">
      <section className="panel">
        <div className="page-heading">
          <p>Verify Watermark</p>
          <h1>Compare extracted DCT signal</h1>
        </div>

        <FileUpload label="Image upload" file={file} onChange={onFileChange} />

        {error && <div className="error">{error}</div>}

        <button className="primary-button" onClick={onVerify} disabled={loading} type="button">
          {loading ? <Loader2 className="spin" size={18} /> : null}
          Verify
        </button>
      </section>

      <section className="panel">
        <ImagePreview src={preview} alt="Verification upload" />
        {result && (
          <ResultCard title={result.status}>
            <dl className="metrics">
              <div>
                <dt>Detected label</dt>
                <dd>{result.detected_label ?? "None"}</dd>
              </div>
              <div>
                <dt>Confidence</dt>
                <dd>{Math.round(result.confidence * 100)}%</dd>
              </div>
              <div>
                <dt>PERSON similarity</dt>
                <dd>{result.person_similarity.toFixed(4)}</dd>
              </div>
              <div>
                <dt>NO_PERSON similarity</dt>
                <dd>{result.no_person_similarity.toFixed(4)}</dd>
              </div>
            </dl>
            <DebugPanel image={file} label={result.detected_label} />
          </ResultCard>
        )}
      </section>
    </div>
  );
}
