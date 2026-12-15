import fs from "fs/promises";
import path from "path";
import crypto from "crypto";

const MAX_RESUME_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_EXTENSIONS = new Set([".pdf", ".doc", ".docx"]);
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/octet-stream", // some browsers send generic octet-stream for .docx/.doc
]);

export interface FileValidationResult {
  valid: boolean;
  error?: string;
  ext: string;
}

/**
 * Validates file size, extension, MIME type, and file magic bytes
 * so malicious executables or non-resume payloads are rejected.
 */
export function validateResumeFile(
  buffer: Buffer,
  fileName: string,
  mimeType: string
): FileValidationResult {
  const ext = path.extname(fileName || "").toLowerCase();

  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return {
      valid: false,
      ext,
      error: "Unsupported file extension. Only PDF, DOC, and DOCX files are allowed.",
    };
  }

  if (buffer.length === 0) {
    return { valid: false, ext, error: "Uploaded file is empty." };
  }

  if (buffer.length > MAX_RESUME_BYTES) {
    return { valid: false, ext, error: "File exceeds maximum 10MB size limit." };
  }

  if (mimeType && !ALLOWED_MIME_TYPES.has(mimeType.toLowerCase())) {
    return {
      valid: false,
      ext,
      error: `Unsupported MIME type (${mimeType}). Upload PDF, DOC, or DOCX.`,
    };
  }

  // Magic-byte signature checks
  if (ext === ".pdf") {
    const header = buffer.subarray(0, 5).toString("ascii");
    if (!header.startsWith("%PDF-")) {
      return { valid: false, ext, error: "Invalid PDF file signature." };
    }
  } else if (ext === ".docx") {
    // ZIP container: PK\x03\x04
    if (buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
      return { valid: false, ext, error: "Invalid DOCX archive signature." };
    }
  } else if (ext === ".doc") {
    // OLE2 Compound Document: D0 CF 11 E0 (or RTF {\rtf for Word .doc exports)
    const isOle =
      buffer[0] === 0xd0 && buffer[1] === 0xcf && buffer[2] === 0x11 && buffer[3] === 0xe0;
    const isRtf = buffer.subarray(0, 5).toString("ascii") === "{\\rtf";
    if (!isOle && !isRtf) {
      return { valid: false, ext, error: "Invalid DOC file signature." };
    }
  }

  return { valid: true, ext };
}

function getStorageDir(): string {
  return path.join(process.cwd(), ".private-storage", "resumes");
}

/**
 * Saves private resume bytes outside public/ directory.
 * Always pairs with DB `fileBytes` in production serverless environments.
 */
export async function savePrivateResumeFile(
  userId: string,
  fileName: string,
  buffer: Buffer
): Promise<string> {
  const safeUser = userId.replace(/[^a-zA-Z0-9_-]/g, "");
  const ext = path.extname(fileName).toLowerCase() || ".pdf";
  const storageKey = `${safeUser}/${crypto.randomUUID()}${ext}`;
  const fullPath = path.join(getStorageDir(), storageKey);

  try {
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, buffer);
  } catch {
    // Serverless read-only filesystems rely on DB fileBytes column
  }

  return storageKey;
}

export async function readPrivateResumeFile(
  storageKey: string | null | undefined,
  dbFileBytes?: Uint8Array | Buffer | null
): Promise<Buffer | null> {
  if (dbFileBytes && dbFileBytes.length > 0) {
    return Buffer.from(dbFileBytes);
  }
  if (!storageKey) return null;

  const resolved = path.resolve(getStorageDir(), storageKey);
  const root = path.resolve(getStorageDir());
  if (!resolved.startsWith(root)) {
    throw new Error("Path traversal attempt blocked");
  }

  try {
    return await fs.readFile(resolved);
  } catch {
    return null;
  }
}

export async function deletePrivateResumeFile(storageKey: string | null | undefined): Promise<void> {
  if (!storageKey) return;
  const resolved = path.resolve(getStorageDir(), storageKey);
  const root = path.resolve(getStorageDir());
  if (!resolved.startsWith(root)) return;
  try {
    await fs.unlink(resolved);
  } catch {
    // Ignore missing file on disk
  }
}
