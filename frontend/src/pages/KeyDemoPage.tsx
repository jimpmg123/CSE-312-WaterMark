import { useEffect, useMemo, useState } from "react";
import { KeyRound, RefreshCw } from "lucide-react";

type CodeSet = {
  person: string;
  noPerson: string;
};

const DEFAULT_SECRET = "local-cse312-demo-secret";
const DEFAULT_CODES: CodeSet = { person: "", noPerson: "" };

export default function KeyDemoPage() {
  const [baselineSecret, setBaselineSecret] = useState(DEFAULT_SECRET);
  const [secret, setSecret] = useState("local-cse312-demo-secret-v2");
  const [baselineCodes, setBaselineCodes] = useState<CodeSet>(DEFAULT_CODES);
  const [currentCodes, setCurrentCodes] = useState<CodeSet>(DEFAULT_CODES);

  useEffect(() => {
    void computeCodes(baselineSecret).then(setBaselineCodes);
  }, [baselineSecret]);

  useEffect(() => {
    void computeCodes(secret).then(setCurrentCodes);
  }, [secret]);

  const personDiff = useMemo(
    () => countChangedBits(baselineCodes.person, currentCodes.person),
    [baselineCodes.person, currentCodes.person],
  );
  const noPersonDiff = useMemo(
    () => countChangedBits(baselineCodes.noPerson, currentCodes.noPerson),
    [baselineCodes.noPerson, currentCodes.noPerson],
  );

  return (
    <div className="key-demo">
      <section className="panel">
        <div className="page-heading">
          <p>Key Code Demo</p>
          <h1>SHA-256 secret key visualization</h1>
        </div>

        <div className="key-form">
          <label>
            Before secret key
            <input value={baselineSecret} onChange={(event) => setBaselineSecret(event.target.value)} />
          </label>
          <label>
            After secret key
            <input value={secret} onChange={(event) => setSecret(event.target.value)} />
          </label>
        </div>

        <div className="inline-actions">
          <button className="secondary-button" type="button" onClick={() => setSecret(`${secret}-changed`)}>
            <RefreshCw size={16} />
            Change demo key
          </button>
          <div className="key-note">
            This page computes demo codes in the browser. It does not expose or change the backend
            `.env` secret.
          </div>
        </div>
      </section>

      <section className="code-compare-grid">
        <CodeCompareCard
          title="PERSON"
          before={baselineCodes.person}
          after={currentCodes.person}
          changedBits={personDiff}
        />
        <CodeCompareCard
          title="NO_PERSON"
          before={baselineCodes.noPerson}
          after={currentCodes.noPerson}
          changedBits={noPersonDiff}
        />
      </section>
    </div>
  );
}

function CodeCompareCard({
  title,
  before,
  after,
  changedBits,
}: {
  title: string;
  before: string;
  after: string;
  changedBits: number;
}) {
  return (
    <section className="panel code-card">
      <div className="code-card-title">
        <KeyRound size={20} />
        <h2>{title} 128-bit code</h2>
      </div>
      <div className="change-pill">{changedBits} / 128 bits changed</div>

      <div className="code-row">
        <span>Before</span>
        <BitString value={before} compareTo={after} />
      </div>
      <div className="code-row">
        <span>After</span>
        <BitString value={after} compareTo={before} highlightChanges />
      </div>
    </section>
  );
}

function BitString({
  value,
  compareTo,
  highlightChanges = false,
}: {
  value: string;
  compareTo: string;
  highlightChanges?: boolean;
}) {
  const visible = value.slice(0, 64);
  return (
    <code className="bit-string">
      {visible.split("").map((bit, index) => {
        const changed = highlightChanges && compareTo[index] && bit !== compareTo[index];
        return (
          <span className={changed ? "bit changed" : "bit"} key={`${index}-${bit}`}>
            {bit}
          </span>
        );
      })}
      <span className="bit-fade">...</span>
    </code>
  );
}

async function computeCodes(secret: string): Promise<CodeSet> {
  const [person, noPerson] = await Promise.all([
    codeFor(secret, "PERSON"),
    codeFor(secret, "NO_PERSON"),
  ]);
  return { person, noPerson };
}

async function codeFor(secret: string, label: "PERSON" | "NO_PERSON"): Promise<string> {
  const data = new TextEncoder().encode(`${secret}:${label}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  const bytes = Array.from(new Uint8Array(digest));
  return bytes
    .map((byte) => byte.toString(2).padStart(8, "0"))
    .join("")
    .slice(0, 128);
}

function countChangedBits(before: string, after: string): number {
  if (!before || !after) {
    return 0;
  }
  return before.split("").reduce((count, bit, index) => count + (bit !== after[index] ? 1 : 0), 0);
}
