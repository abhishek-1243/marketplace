import "server-only";
import { randomUUID } from "crypto";
import {
  AbortMultipartUploadCommand, CompleteMultipartUploadCommand, CopyObjectCommand, CreateMultipartUploadCommand, DeleteObjectCommand,
  GetObjectCommand, HeadObjectCommand, ListPartsCommand, PutObjectCommand, S3Client, UploadPartCommand, type Part,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "@/lib/env";
import { stagingPrefix } from "@/lib/upload-session";
import { stagingStorage } from "@/lib/upload-session-jobs";

const s3 = new S3Client({
  region: env.AWS_REGION,
  credentials: env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY ? {
    accessKeyId: env.AWS_ACCESS_KEY_ID,
    secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
  } : undefined,
  requestChecksumCalculation: "WHEN_REQUIRED",
});

export const MEDIA_BUCKET = env.AWS_S3_MEDIA_BUCKET;
export const storageConfigured = Boolean(MEDIA_BUCKET);
const UPLOAD_URL_TTL = 10 * 60;
const signedChecksum = { unhoistableHeaders: new Set(["x-amz-checksum-sha256"]) };

export class UploadIncompleteError extends Error {}

function safeName(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9._-]/g, "-").slice(-100);
}

export function createObjectKey(userId: string, category: string, fileName: string) {
  return `${category}/${userId}/${randomUUID()}-${safeName(fileName)}`;
}

export async function createPresignedUpload(objectKey: string, contentType: string, sizeBytes: number, checksum: string) {
  return getSignedUrl(
    s3,
    new PutObjectCommand({
      Bucket: MEDIA_BUCKET,
      Key: objectKey,
      ContentType: contentType,
      // Signed into the URL so the upload cannot exceed the size validated by the API.
      ContentLength: sizeBytes,
      ChecksumSHA256: checksum,
      ServerSideEncryption: "AES256",
      IfNoneMatch: "*",
    }),
    { expiresIn: UPLOAD_URL_TTL, ...signedChecksum },
  );
}

export async function startMultipartUpload(objectKey: string, contentType: string) {
  const result = await s3.send(new CreateMultipartUploadCommand({
    Bucket: MEDIA_BUCKET, Key: objectKey, ContentType: contentType, ServerSideEncryption: "AES256", ChecksumAlgorithm: "SHA256",
  }));
  if (!result.UploadId) throw new Error("S3 did not start the upload");
  return result.UploadId;
}

export async function createPresignedPart(objectKey: string, uploadId: string, partNumber: number, sizeBytes: number, checksum: string) {
  return getSignedUrl(
    s3,
    new UploadPartCommand({ Bucket: MEDIA_BUCKET, Key: objectKey, UploadId: uploadId, PartNumber: partNumber, ContentLength: sizeBytes, ChecksumSHA256: checksum }),
    { expiresIn: UPLOAD_URL_TTL, ...signedChecksum },
  );
}

export async function listUploadedParts(objectKey: string, uploadId: string) {
  const parts: Part[] = [];
  let PartNumberMarker: string | undefined;
  do {
    const page = await s3.send(new ListPartsCommand({ Bucket: MEDIA_BUCKET, Key: objectKey, UploadId: uploadId, PartNumberMarker }));
    parts.push(...(page.Parts ?? []));
    PartNumberMarker = page.IsTruncated ? page.NextPartNumberMarker : undefined;
  } while (PartNumberMarker);
  return parts;
}

export async function completeMultipartUpload(objectKey: string, uploadId: string, expected: { partNumber: number; sizeBytes: number }[]) {
  const parts = await listUploadedParts(objectKey, uploadId);
  const byNumber = new Map(parts.map((part) => [part.PartNumber, part]));
  const complete = parts.length === expected.length && expected.every(({ partNumber, sizeBytes }) => {
    const part = byNumber.get(partNumber);
    return part?.ETag && part.ChecksumSHA256 && part.Size === sizeBytes;
  });
  if (!complete) throw new UploadIncompleteError("Some parts are missing or the wrong size");
  await s3.send(new CompleteMultipartUploadCommand({
    Bucket: MEDIA_BUCKET, Key: objectKey, UploadId: uploadId, IfNoneMatch: "*",
    MultipartUpload: { Parts: expected.map(({ partNumber }) => ({ PartNumber: partNumber, ETag: byNumber.get(partNumber)!.ETag, ChecksumSHA256: byNumber.get(partNumber)!.ChecksumSHA256 })) },
  }));
}

export async function abortMultipartUpload(objectKey: string, uploadId: string) {
  await s3.send(new AbortMultipartUploadCommand({ Bucket: MEDIA_BUCKET, Key: objectKey, UploadId: uploadId }));
}

export async function uploadObject(objectKey: string, body: Buffer, contentType: string) {
  const result = await s3.send(new PutObjectCommand({
    Bucket: MEDIA_BUCKET,
    Key: objectKey,
    Body: body,
    ContentType: contentType,
    ServerSideEncryption: "AES256",
  }));
  return result.ETag ?? null;
}

export async function verifyObject(objectKey: string) {
  const result = await s3.send(new HeadObjectCommand({ Bucket: MEDIA_BUCKET, Key: objectKey, ChecksumMode: "ENABLED" }));
  return {
    contentType: result.ContentType ?? "application/octet-stream",
    sizeBytes: result.ContentLength ?? 0,
    encrypted: result.ServerSideEncryption === "AES256" || result.ServerSideEncryption === "aws:kms",
    checksum: result.ChecksumSHA256 ?? null,
    etag: result.ETag ?? null,
  };
}

export async function copyVerifiedObject(sourceKey: string, targetKey: string, sourceEtag: string) {
  await s3.send(new CopyObjectCommand({
    Bucket: MEDIA_BUCKET, Key: targetKey, CopySource: encodeURI(`${MEDIA_BUCKET}/${sourceKey}`),
    CopySourceIfMatch: sourceEtag, MetadataDirective: "COPY", ServerSideEncryption: "AES256",
  }));
}

export async function deleteObject(objectKey: string) {
  await s3.send(new DeleteObjectCommand({ Bucket: MEDIA_BUCKET, Key: objectKey }));
}

export function clearStaging(sessionId: string) {
  return stagingStorage(s3, MEDIA_BUCKET).clearPrefix(stagingPrefix(sessionId));
}

export async function createPresignedDownload(objectKey: string, fileName?: string) {
  return getSignedUrl(
    s3,
    new GetObjectCommand({
      Bucket: MEDIA_BUCKET,
      Key: objectKey,
      ResponseContentDisposition: fileName ? `attachment; filename="${safeName(fileName)}"` : undefined,
    }),
    { expiresIn: 5 * 60 },
  );
}

export function publicMediaUrl(objectKey: string) {
  return `${env.AWS_CLOUDFRONT_URL.replace(/\/$/, "")}/${objectKey}`;
}

export async function deleteOwnProfileMedia(userId: string, url: string | null | undefined) {
  const prefix = publicMediaUrl(`profile/${userId}/`);
  if (!env.AWS_CLOUDFRONT_URL || !url?.startsWith(prefix)) return;
  const objectKey = `profile/${userId}/${url.slice(prefix.length)}`;
  if (objectKey.includes("..") || objectKey.includes("?") || objectKey.includes("#")) return;
  await s3.send(new DeleteObjectCommand({ Bucket: MEDIA_BUCKET, Key: objectKey }));
}
