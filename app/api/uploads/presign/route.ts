import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { createClient } from "@/lib/supabase/server";
import {
  R2_BUCKET_NAME,
  r2Client,
} from "@/lib/r2";

const allowedTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "audio/webm",
  "audio/mpeg",
  "audio/mp4",
  "audio/wav",
  "audio/x-wav",
]);

const attachmentFolders: Record<string, string> = {
  ITEM_PHOTO: "item-photos",
  RECEIPT_PHOTO: "receipt-photos",
  VOICE_RECORDING: "voice-recordings",
  OTHER: "other-files",
};

function safeFileName(fileName: string) {
  return fileName
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 120);
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();

    const {
      data: claimsData,
      error: claimsError,
    } = await supabase.auth.getClaims();

    if (claimsError || !claimsData?.claims) {
      return Response.json(
        {
          success: false,
          message: "You must log in before uploading files.",
        },
        {
          status: 401,
        },
      );
    }

    const body = await request.json();

    const returnId =
      typeof body.returnId === "string"
        ? body.returnId
        : "";

    const attachmentType =
      typeof body.attachmentType === "string"
        ? body.attachmentType
        : "";

    const fileName =
      typeof body.fileName === "string"
        ? body.fileName
        : "";

    const contentType =
      typeof body.contentType === "string"
        ? body.contentType
        : "";

    const sizeBytes =
      typeof body.sizeBytes === "number"
        ? body.sizeBytes
        : 0;

    if (
      !returnId ||
      !attachmentType ||
      !fileName ||
      !contentType ||
      !sizeBytes
    ) {
      return Response.json(
        {
          success: false,
          message: "Required upload details are missing.",
        },
        {
          status: 400,
        },
      );
    }

    if (!attachmentFolders[attachmentType]) {
      return Response.json(
        {
          success: false,
          message: "Invalid attachment type.",
        },
        {
          status: 400,
        },
      );
    }

    if (!allowedTypes.has(contentType)) {
      return Response.json(
        {
          success: false,
          message: "This file type is not allowed.",
        },
        {
          status: 400,
        },
      );
    }

    const maxSize =
      attachmentType === "VOICE_RECORDING"
        ? 25 * 1024 * 1024
        : 10 * 1024 * 1024;

    if (sizeBytes > maxSize) {
      return Response.json(
        {
          success: false,
          message:
            attachmentType === "VOICE_RECORDING"
              ? "Voice recording must be below 25 MB."
              : "Photo or document must be below 10 MB.",
        },
        {
          status: 400,
        },
      );
    }

    const {
      data: returnRecord,
      error: returnError,
    } = await supabase
      .from("returns")
      .select("id, return_number")
      .eq("id", returnId)
      .single();

    if (returnError || !returnRecord) {
      return Response.json(
        {
          success: false,
          message:
            "Return request was not found or you do not have access.",
        },
        {
          status: 404,
        },
      );
    }

    const folder =
      attachmentFolders[attachmentType];

    const objectKey = [
      "returns",
      returnRecord.return_number,
      folder,
      `${crypto.randomUUID()}-${safeFileName(fileName)}`,
    ].join("/");

    const command = new PutObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: objectKey,
      ContentType: contentType,
    });

    const uploadUrl = await getSignedUrl(
      r2Client,
      command,
      {
        expiresIn: 300,
      },
    );

    return Response.json({
      success: true,
      uploadUrl,
      objectKey,
      returnNumber: returnRecord.return_number,
      expiresInSeconds: 300,
    });
  } catch (error) {
    console.error(
      "Could not generate R2 upload URL:",
      error,
    );

    return Response.json(
      {
        success: false,
        message:
          "The secure upload URL could not be generated.",
      },
      {
        status: 500,
      },
    );
  }
}