import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

const allowedTypes = new Set(["application/pdf", "image/jpeg", "image/png"]);

export class StorageConfigurationError extends Error {
  constructor(message = "Private document storage is not configured.") {
    super(message);
    this.name = "StorageConfigurationError";
  }
}

let s3Client: S3Client | null = null;

export function isValidDocument(bytes: Uint8Array, contentType: string) {
  if (!allowedTypes.has(contentType)) return false;
  if (contentType === "application/pdf") return Buffer.from(bytes).subarray(0, 5).toString() === "%PDF-";
  if (contentType === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  return (
    contentType === "image/png" &&
    Buffer.from(bytes).subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  );
}

function getBucket() {
  const bucket = process.env.OBJECT_STORAGE_BUCKET;
  if (!bucket) return null;
  const accessKeyId = process.env.OBJECT_STORAGE_ACCESS_KEY;
  const secretAccessKey = process.env.OBJECT_STORAGE_SECRET_KEY;
  if (Boolean(accessKeyId) !== Boolean(secretAccessKey)) {
    throw new StorageConfigurationError("Both object-storage access key fields must be configured.");
  }
  s3Client ??= new S3Client({
    region: process.env.OBJECT_STORAGE_REGION || "ap-south-1",
    endpoint: process.env.OBJECT_STORAGE_ENDPOINT || undefined,
    forcePathStyle: Boolean(process.env.OBJECT_STORAGE_ENDPOINT),
    ...(accessKeyId && secretAccessKey
      ? { credentials: { accessKeyId, secretAccessKey } }
      : {}),
  });
  return {
    bucket,
    client: s3Client,
  };
}

function localRoot() {
  if (process.env.NODE_ENV === "production") throw new StorageConfigurationError();
  return path.resolve(process.cwd(), ".private-uploads");
}

function localPath(key: string) {
  const root = localRoot();
  const filePath = path.resolve(root, key);
  if (!filePath.startsWith(`${root}${path.sep}`)) {
    throw new Error("Invalid private storage key.");
  }
  return filePath;
}

export async function scanDocument(bytes: Uint8Array, fileName: string, contentType: string) {
  const scannerUrl = process.env.MALWARE_SCAN_URL;
  const scannerToken = process.env.MALWARE_SCAN_TOKEN;
  if (!scannerUrl || !scannerToken) {
    if (process.env.NODE_ENV === "production") {
      throw new StorageConfigurationError("Configure a malware scanner before accepting production uploads.");
    }
    return;
  }

  const form = new FormData();
  const scannerBytes = new Uint8Array(bytes.length);
  scannerBytes.set(bytes);
  form.append("file", new Blob([scannerBytes.buffer], { type: contentType }), path.basename(fileName));
  const response = await fetch(scannerUrl, {
    method: "POST",
    headers: { Authorization: `Bearer ${scannerToken}` },
    body: form,
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`Malware scanner returned HTTP ${response.status}.`);
  const result: unknown = await response.json();
  if (
    !result ||
    typeof result !== "object" ||
    !("clean" in result) ||
    result.clean !== true
  ) {
    throw new Error("Document was not cleared by the malware scanner.");
  }
}

export async function putPrivateObject(key: string, bytes: Uint8Array, contentType: string) {
  const bucket = getBucket();
  if (bucket) {
    await bucket.client.send(
      new PutObjectCommand({
        Bucket: bucket.bucket,
        Key: key,
        Body: bytes,
        ContentType: contentType,
        ServerSideEncryption: "AES256",
      }),
    );
    return;
  }

  const filePath = localPath(key);
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, bytes, { flag: "wx" });
}

export async function deletePrivateObject(key: string) {
  const bucket = getBucket();
  if (bucket) {
    await bucket.client.send(new DeleteObjectCommand({ Bucket: bucket.bucket, Key: key }));
    return;
  }
  await rm(localPath(key), { force: true });
}

export async function getPrivateObject(
  key: string,
  input: { contentType: string; fileName: string },
) {
  const bucket = getBucket();
  if (bucket) {
    return {
      redirectUrl: await getSignedUrl(
        bucket.client,
        new GetObjectCommand({
          Bucket: bucket.bucket,
          Key: key,
          ResponseContentType: input.contentType,
          ResponseContentDisposition: `attachment; filename="${input.fileName.replace(/["\\]/g, "_")}"`,
        }),
        { expiresIn: 60 },
      ),
      bytes: null,
    };
  }
  return { redirectUrl: null, bytes: await readFile(localPath(key)) };
}

export function newPrivateStorageKey(organizationId: string, patientId: string) {
  return `org/${organizationId}/patients/${patientId}/${randomUUID()}`;
}
