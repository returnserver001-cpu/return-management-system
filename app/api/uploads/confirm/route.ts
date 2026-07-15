import { HeadObjectCommand } from "@aws-sdk/client-s3";
import { createClient } from "@/lib/supabase/server";
import {
  R2_BUCKET_NAME,
  r2Client,
} from "@/lib/r2";

const allowedAttachmentTypes = new Set([
  "ITEM_PHOTO",
  "RECEIPT_PHOTO",
  "VOICE_RECORDING",
  "OTHER",
]);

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
          message: "You must log in before confirming uploads.",
        },
        {
          status: 401,
        },
      );
    }

    const userId = claimsData.claims.sub as string;
    const body = await request.json();

    const returnId =
      typeof body.returnId === "string"
        ? body.returnId
        : "";

    const returnItemId =
      typeof body.returnItemId === "string" &&
      body.returnItemId.trim()
        ? body.returnItemId
        : null;

    const attachmentType =
      typeof body.attachmentType === "string"
        ? body.attachmentType
        : "";

    const objectKey =
      typeof body.objectKey === "string"
        ? body.objectKey
        : "";

    const originalFilename =
      typeof body.originalFilename === "string"
        ? body.originalFilename
        : "";

    const mimeType =
      typeof body.mimeType === "string"
        ? body.mimeType
        : "";

    const sizeBytes =
      typeof body.sizeBytes === "number"
        ? body.sizeBytes
        : 0;

    const durationSeconds =
      typeof body.durationSeconds === "number"
        ? Math.max(0, Math.round(body.durationSeconds))
        : null;

    if (
      !returnId ||
      !attachmentType ||
      !objectKey ||
      !originalFilename ||
      !mimeType ||
      sizeBytes <= 0
    ) {
      return Response.json(
        {
          success: false,
          message: "Required file information is missing.",
        },
        {
          status: 400,
        },
      );
    }

    if (!allowedAttachmentTypes.has(attachmentType)) {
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

    // RLS checks whether this logged-in user can access the return.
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
            "Return request was not found or access is denied.",
        },
        {
          status: 404,
        },
      );
    }

    const expectedPrefix =
      `returns/${returnRecord.return_number}/`;

    if (!objectKey.startsWith(expectedPrefix)) {
      return Response.json(
        {
          success: false,
          message:
            "The uploaded file does not belong to this return request.",
        },
        {
          status: 400,
        },
      );
    }

    // Confirm that the file really exists in Cloudflare R2.
    const objectDetails = await r2Client.send(
      new HeadObjectCommand({
        Bucket: R2_BUCKET_NAME,
        Key: objectKey,
      }),
    );

    if (
      typeof objectDetails.ContentLength === "number" &&
      objectDetails.ContentLength !== sizeBytes
    ) {
      return Response.json(
        {
          success: false,
          message: "Uploaded file size verification failed.",
        },
        {
          status: 400,
        },
      );
    }

    if (
      returnItemId &&
      attachmentType === "ITEM_PHOTO"
    ) {
      const {
        data: itemRecord,
        error: itemError,
      } = await supabase
        .from("return_items")
        .select("id, return_id")
        .eq("id", returnItemId)
        .eq("return_id", returnId)
        .single();

      if (itemError || !itemRecord) {
        return Response.json(
          {
            success: false,
            message:
              "The selected item does not belong to this return request.",
          },
          {
            status: 400,
          },
        );
      }
    }

    const {
      data: attachment,
      error: attachmentError,
    } = await supabase
      .from("return_attachments")
      .insert({
        return_id: returnId,
        return_item_id: returnItemId,
        attachment_type: attachmentType,
        object_key: objectKey,
        original_filename: originalFilename,
        mime_type: mimeType,
        size_bytes: sizeBytes,
        duration_seconds: durationSeconds,
        uploaded_by: userId,
      })
      .select(
        `
          id,
          return_id,
          return_item_id,
          attachment_type,
          object_key,
          original_filename,
          mime_type,
          size_bytes,
          duration_seconds,
          created_at
        `,
      )
      .single();

    if (attachmentError || !attachment) {
      throw new Error(
        attachmentError?.message ||
          "Attachment information could not be saved.",
      );
    }

    return Response.json({
      success: true,
      message: "Upload confirmed successfully.",
      attachment,
    });
  } catch (error) {
    console.error(
      "Upload confirmation failed:",
      error,
    );

    return Response.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Upload confirmation failed.",
      },
      {
        status: 500,
      },
    );
  }
}