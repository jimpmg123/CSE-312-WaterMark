type ImagePreviewProps = {
  src?: string;
  alt: string;
};

export default function ImagePreview({ src, alt }: ImagePreviewProps) {
  return (
    <div className="image-preview">
      {src ? <img src={src} alt={alt} /> : <span>No image selected</span>}
    </div>
  );
}
