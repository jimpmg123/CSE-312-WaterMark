export default function ExplanationPage() {
  return (
    <section className="panel explanation">
      <div className="page-heading">
        <p>Project Explanation / Ethics Notes</p>
        <h1>Invisible watermarking for provenance</h1>
      </div>

      <div className="note-grid">
        <article>
          <h2>1. Provenance, not detection</h2>
          <p>
            This prototype does not claim to detect all AI-generated images. It verifies whether an
            image appears to have passed through this project&apos;s trusted watermarking pipeline.
          </p>
        </article>
        <article>
          <h2>2. DCT signal</h2>
          <p>
            The backend hides binary bits in mid-frequency luminance DCT coefficient pairs across
            8 x 8 blocks, using a secret-key-based block order.
          </p>
        </article>
        <article>
          <h2>3. 128-bit codes</h2>
          <p>
            PERSON and NO_PERSON payloads are deterministic pseudo-random 128-bit codes generated
            from SHA-256(secret key + label).
          </p>
        </article>
        <article>
          <h2>4. Limitations</h2>
          <p>
            Compression, resizing, cropping, added noise, screenshot recapture, and lack of adoption
            can damage or remove the signal. Similarity scoring gives a practical confidence estimate.
          </p>
        </article>
      </div>
    </section>
  );
}
