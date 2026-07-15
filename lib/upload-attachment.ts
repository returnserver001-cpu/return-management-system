export type AttachmentType =
  | "ITEM_PHOTO"
  | "RECEIPT_PHOTO"
  | "VOICE_RECORDING"
  | "OTHER";

type UploadAttachmentInput = {
  returnId: string;
  returnItemId?: string | null;
  attachmentType: AttachmentType;
  file: File;
  durationSeconds?: number | null;
};

type PresignResponse = {
  success: boolean;
  message?: string;
  uploadUrl?: string;
  objectKey?: string;
  returnNumber?: string;
};

type ConfirmResponse = {
  success: boolean;
  message?: string;
  attachment?: {
    id: string;
    object_key: string;
    attachment_type: AttachmentType;
  };
};

async function readJson<T>(
  response: Response,
): Promise<T | null> {
  try {
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

export async function uploadAttachment({
  returnId,
  returnItemId = null,
  attachmentType,
  file,
  durationSeconds = null,
}: UploadAttachmentInput) {
  if (!returnId) {
    throw new Error("Return ID is missing.");
  }

  if (!file) {
    throw new Error("Please select a file.");
  }

  if (!file.type) {
    throw new Error(
      "The selected file type could not be identified.",
    );
  }

  /*
   * Step 1:
   * Ask our backend for a temporary secure R2 upload URL.
   */
  const presignResponse = await fetch(
    "/api/uploads/presign",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        returnId,
        attachmentType,
        fileName: file.name,
        contentType: file.type,
        sizeBytes: file.size,
      }),
    },
  );

  const presignData =
    await readJson<PresignResponse>(presignResponse);

  if (
    !presignResponse.ok ||
    !presignData?.success ||
    !presignData.uploadUrl ||
    !presignData.objectKey
  ) {
    throw new Error(
      presignData?.message ||
        "Secure upload permission could not be created.",
    );
  }

  /*
   * Step 2:
   * Upload the actual file directly from the browser to R2.
   * The Content-Type must match the value used when signing.
   */
  const r2Response = await fetch(
    presignData.uploadUrl,
    {
      method: "PUT",
      headers: {
        "Content-Type": file.type,
      },
      body: file,
    },
  );

  if (!r2Response.ok) {
    throw new Error(
      `Cloudflare R2 upload failed (${r2Response.status}).`,
    );
  }

  /*
   * Step 3:
   * Confirm the upload and save its metadata in Supabase.
   */
  const confirmResponse = await fetch(
    "/api/uploads/confirm",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        returnId,
        returnItemId,
        attachmentType,
        objectKey: presignData.objectKey,
        originalFilename: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
        durationSeconds,
      }),
    },
  );

  const confirmData =
    await readJson<ConfirmResponse>(confirmResponse);

  if (
    !confirmResponse.ok ||
    !confirmData?.success ||
    !confirmData.attachment
  ) {
    throw new Error(
      confirmData?.message ||
        "The uploaded file information could not be saved.",
    );
  }

  return {
    attachmentId: confirmData.attachment.id,
    objectKey: confirmData.attachment.object_key,
    attachmentType:
      confirmData.attachment.attachment_type,
    returnNumber: presignData.returnNumber ?? null,
  };
}