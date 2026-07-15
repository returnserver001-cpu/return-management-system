import { HeadBucketCommand } from "@aws-sdk/client-s3";
import {
  r2Client,
  R2_BUCKET_NAME,
} from "@/lib/r2";

export async function GET() {
  try {
    await r2Client.send(
      new HeadBucketCommand({
        Bucket: R2_BUCKET_NAME,
      }),
    );

    return Response.json({
      success: true,
      message: "Cloudflare R2 connection successful",
      bucket: R2_BUCKET_NAME,
    });
  } catch (error) {
    console.error(
      "Cloudflare R2 connection test failed:",
      error,
    );

    return Response.json(
      {
        success: false,
        message:
          "R2 connection failed. Check Account ID, Access Key, Secret Key and bucket name.",
      },
      {
        status: 500,
      },
    );
  }
}