"use client";

type ReturnFilePickerProps = {
  label: string;
  description: string;
  accept: string;
  file: File | null;
  disabled?: boolean;
  required?: boolean;
  onChange: (file: File | null) => void;
};

function formatFileSize(size: number) {
  if (size < 1024) {
    return `${size} B`;
  }

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }

  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export default function ReturnFilePicker({
  label,
  description,
  accept,
  file,
  disabled = false,
  required = false,
  onChange,
}: ReturnFilePickerProps) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
      <div className="mb-3">
        <p className="text-sm font-bold text-[#0b1330]">
          {label}

          {required && (
            <span className="ml-1 text-red-600">*</span>
          )}
        </p>

        <p className="mt-1 text-xs leading-5 text-slate-500">
          {description}
        </p>
      </div>

      <label
        className={`flex min-h-24 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-5 text-center transition ${
          disabled
            ? "cursor-not-allowed border-slate-200 bg-slate-100 opacity-60"
            : "border-slate-300 bg-white hover:border-[#c81a26] hover:bg-red-50/30"
        }`}
      >
        <input
          type="file"
          accept={accept}
          disabled={disabled}
          className="hidden"
          onChange={(event) => {
            const selectedFile =
              event.target.files?.[0] ?? null;

            onChange(selectedFile);

            event.target.value = "";
          }}
        />

        <span className="text-2xl">📎</span>

        <span className="mt-2 text-sm font-semibold text-slate-700">
          Select file
        </span>

        <span className="mt-1 text-xs text-slate-400">
          Click here to browse
        </span>
      </label>

      {file && (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-emerald-800">
              {file.name}
            </p>

            <p className="mt-0.5 text-[11px] text-emerald-700">
              {formatFileSize(file.size)}
            </p>
          </div>

          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange(null)}
            className="shrink-0 rounded border border-red-200 bg-white px-2 py-1 text-[11px] font-bold text-red-600 hover:bg-red-50"
          >
            Remove
          </button>
        </div>
      )}
    </div>
  );
}