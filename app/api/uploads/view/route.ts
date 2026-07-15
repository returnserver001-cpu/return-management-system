import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { createClient } from "@/lib/supabase/server";
import {
  R2_BUCKET_NAME,
  r2Client,
} from "@/lib/r2";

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
          message: "You must log in to view this file.",
        },
        {
          status: 401,
        },
      );
    }

    const body = await request.json();

    const attachmentId =
      typeof body.attachmentId === "string"
        ? body.attachmentId
        : "";

    if (!attachmentId) {
      return Response.json(
        {
          success: false,
          message: "Attachment ID is missing.",
        },
        {
          status: 400,
        },
      );
    }

    /*
     * RLS checks whether the logged-in user is allowed
     * to access this attachment.
     */
    const {
      data: attachment,
      error: attachmentError,
    } = await supabase
      .from("return_attachments")
      .select(
        `
          id,
          object_key,
          original_filename,
          mime_type,
          attachment_type
        `,
      )
      .eq("id", attachmentId)
      .single();

    if (attachmentError || !attachment) {
      return Response.json(
        {
          success: false,
          message:
            "Attachment was not found or access is denied.",
        },
        {
          status: 404,
        },
      );
    }

    const command = new GetObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: attachment.object_key,

      ResponseContentType:
        attachment.mime_type || undefined,

      ResponseContentDisposition:
        `inline; filename="${safeFileName(
          attachment.original_filename,
        )}"`,
    });

    const viewUrl = await getSignedUrl(
      r2Client,
      command,
      {
        expiresIn: 300,
      },
    );

    return Response.json({
      success: true,
      viewUrl,
      originalFilename: attachment.original_filename,
      mimeType: attachment.mime_type,
      attachmentType: attachment.attachment_type,
      expiresInSeconds: 300,
    });
  } catch (error) {
    console.error(
      "Secure attachment URL creation failed:",
      error,
    );

    return Response.json(
      {
        success: false,
        message:
          "A secure file-viewing URL could not be created.",
      },
      {
        status: 500,
      },
    );
  }
}

function safeFileName(fileName: string) {
  return fileName
    .replace(/["\\/\r\n]/g, "_")
    .slice(0, 150);
}