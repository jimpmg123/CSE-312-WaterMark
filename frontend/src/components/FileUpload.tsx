import { ChangeEvent, useId } from "react";
import { Upload } from "lucide-react";

type FileUploadProps = {
  label: string;
  file: File | null;
  onChange: (file: File | null) => void;
};

export default function FileUpload({ label, file, onChange }: FileUploadProps) {
  const id = useId();

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    onChange(event.target.files?.[0] ?? null);
  }

  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <span className={file ? "file-name selected" : "file-name"}>
        {file ? file.name : "No file selected"}
      </span>
      <input id={id} className="visually-hidden" type="file" accept="image/*" onChange={handleChange} />
      <label className="file-button" htmlFor={id}>
        <Upload size={16} />
        Choose file
      </label>
    </div>
  );
}
