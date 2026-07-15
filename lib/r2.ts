import { S3Client } from "@aws-sdk/client-s3";

const accountId = process.env.R2_ACCOUNT_ID;
const accessKeyId = process.env.R2_ACCESS_KEY_ID;
const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
const bucketName = process.env.R2_BUCKET_NAME;

if (!accountId) {
  throw new Error("R2_ACCOUNT_ID is missing from .env.local");
}

if (!accessKeyId) {
  throw new Error("R2_ACCESS_KEY_ID is missing from .env.local");
}

if (!secretAccessKey) {
  throw new Error("R2_SECRET_ACCESS_KEY is missing from .env.local");
}

if (!bucketName) {
  throw new Error("R2_BUCKET_NAME is missing from .env.local");
}

export const r2Client = new S3Client({
  region: "auto",

  endpoint: `https://${accountId}.r2.cloudflarestorage.com`,

  credentials: {
    accessKeyId,
    secretAccessKey,
  },
});

export const R2_BUCKET_NAME = bucketName;