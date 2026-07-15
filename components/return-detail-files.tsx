"use client";

import { useState } from "react";

type ReturnAttachment = {
  id: string;
  return_item_id: string | null;
  attachment_type:
    | "ITEM_PHOTO"
    | "RECEIPT_PHOTO"
    | "VOICE_RECORDING"
    | "OTHER";
  original_filename: string;
  mime_type: string;
  size_bytes: number | null;
  duration_seconds: number | null;
  created_at: string;
};

type ReturnDetailFilesProps = {
  attachments: ReturnAttachment[];
};

type PreviewState = {
  attachmentId: string;
  viewUrl: string;
  mimeType: string;
  originalFilename: string;
} | null;

export default function ReturnDetailFiles({
  attachments,
}: ReturnDetailFilesProps) {
  const [preview, setPreview] = useState<PreviewState>(null);
  const [loadingId, setLoadingId] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  async function openAttachment(
    attachment: ReturnAttachment,
  ) {
    setLoadingId(attachment.id);
    setErrorMessage("");

    try {
      const response = await fetch("/api/uploads/view", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          attachmentId: attachment.id,
        }),
      });

      const data = (await response.json()) as {
        success?: boolean;
        message?: string;
        viewUrl?: string;
        mimeType?: string;
        originalFilename?: string;
      };

      if (!response.ok || !data.success || !data.viewUrl) {
        throw new Error(
          data.message ||
            "The secure file URL could not be created.",
        );
      }

      setPreview({
        attachmentId: attachment.id,
        viewUrl: data.viewUrl,
        mimeType: data.mimeType || attachment.mime_type,
        originalFilename:
          data.originalFilename ||
          attachment.original_filename,
      });
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "The file could not be opened.",
      );
    } finally {
      setLoadingId("");
    }
  }

  if (!attachments.length) {
    return (
      <p className="py-8 text-center text-sm text-slate-500">
        No supporting files are available.
      </p>
    );
  }

  return (
    <div>
      {errorMessage && (
        <div className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">
          {errorMessage}
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {attachments.map((attachment) => (
          <div
            key={attachment.id}
            className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[#0b1330]">
                {attachment.original_filename}
              </p>

              <p className="mt-1 text-xs text-slate-500">
                {formatAttachmentType(
                  attachment.attachment_type,
                )}{" "}
                · {formatFileSize(attachment.size_bytes)}
              </p>
            </div>

            <button
              type="button"
              disabled={loadingId === attachment.id}
              onClick={() => openAttachment(attachment)}
              className="shrink-0 rounded-md bg-[#c81a26] px-3 py-2 text-xs font-bold text-white hover:bg-[#a9131d] disabled:cursor-wait disabled:opacity-60"
            >
              {loadingId === attachment.id
                ? "Opening..."
                : "View"}
            </button>
          </div>
        ))}
      </div>

      {preview && (
        <div className="mt-5 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[#0b1330]">
                {preview.originalFilename}
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Secure preview
              </p>
            </div>

            <div className="flex gap-2">
              <a
                href={preview.viewUrl}
                target="_blank"
                rel="noreferrer"
                className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Open in New Tab
              </a>

              <button
                type="button"
                onClick={() => setPreview(null)}
                className="rounded-md border border-red-200 bg-white px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50"
              >
                Close
              </button>
            </div>
          </div>

          <div className="bg-slate-100 p-4">
            {preview.mimeType.startsWith("image/") && (
              <img
                src={preview.viewUrl}
                alt={preview.originalFilename}
                className="mx-auto max-h-[600px] max-w-full rounded-lg object-contain"
              />
            )}

            {preview.mimeType.startsWith("audio/") && (
              <audio
                key={preview.viewUrl}
                controls
                className="w-full"
                src={preview.viewUrl}
              >
                Your browser does not support audio playback.
              </audio>
            )}

            {preview.mimeType === "application/pdf" && (
              <iframe
                src={preview.viewUrl}
                title={preview.originalFilename}
                className="h-[650px] w-full rounded-lg border-0 bg-white"
              />
            )}

            {!preview.mimeType.startsWith("image/") &&
              !preview.mimeType.startsWith("audio/") &&
              preview.mimeType !== "application/pdf" && (
                <div className="py-10 text-center">
                  <p className="text-sm text-slate-600">
                    A browser preview is not available for this
                    file type.
                  </p>

                  <a
                    href={preview.viewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-4 inline-block rounded-md bg-[#c81a26] px-4 py-2 text-sm font-bold text-white"
                  >
                    Open File
                  </a>
                </div>
              )}
          </div>
        </div>
      )}
    </div>
  );
}

function formatAttachmentType(value: string) {
  return value
    .toLowerCase()
    .split("_")
    .map(
      (word) =>
        word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(" ");
}

function formatFileSize(size: number | null) {
  if (!size) {
    return "Unknown size";
  }

  if (size < 1024) {
    return `${size} B`;
  }

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }

  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}
