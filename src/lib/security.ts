import { z } from "zod";

/* ---------- text sanitization ---------- */

// eslint-disable-next-line no-control-regex -- stripping control chars IS the point of this sanitizer
const CONTROL_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
// zero-width + bidi override characters used for spoofing
const SPOOF_RE = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;

/** Strip control/spoofing characters from any user-generated text before rendering. */
export function sanitizeText(input: string | null | undefined, max = 4000): string {
  if (!input) return "";
  return input.replace(CONTROL_RE, "").replace(SPOOF_RE, "").slice(0, max);
}

/* ---------- url safety ---------- */

const SAFE_PROTOCOLS = new Set(["http:", "https:"]);

/** Returns the URL only when it uses a safe protocol; otherwise null. */
export function safeUrl(input: string | null | undefined, allowedHosts?: string[]): string | null {
  if (!input) return null;
  let u: URL;
  try {
    u = new URL(
      input,
      typeof window !== "undefined" ? window.location.origin : "https://localhost",
    );
  } catch {
    return null;
  }
  if (!SAFE_PROTOCOLS.has(u.protocol)) return null;
  if (allowedHosts && !allowedHosts.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`))) {
    return null;
  }
  return u.toString();
}

export const isSpotifyUrl = (url: string) => safeUrl(url, ["spotify.com"]) !== null;

/* ---------- upload validation ---------- */

export const MAX_UPLOAD_BYTES: Record<string, number> = {
  image: 10 * 1024 * 1024,
  video: 50 * 1024 * 1024,
  audio: 20 * 1024 * 1024,
  voice: 20 * 1024 * 1024,
  file: 25 * 1024 * 1024,
};

const ALLOWED_MIME: Record<string, RegExp> = {
  image: /^image\/(jpeg|png|webp|gif|heic|heif)$/i,
  video: /^video\/(mp4|webm|quicktime|x-matroska)$/i,
  audio: /^audio\//i,
  voice: /^audio\//i,
  file: /^(image\/(jpeg|png|webp|gif)|video\/(mp4|webm)|audio\/|application\/(pdf|zip|msword|vnd\.openxmlformats-officedocument\.[a-z.]+|vnd\.ms-excel|vnd\.ms-powerpoint)|text\/plain)$/i,
};

/** Extensions that can execute or be served as active content — never allowed. */
const BLOCKED_EXT =
  /\.(html?|htm|svg|xhtml|xml|js|mjs|cjs|jsx|ts|php|phtml|exe|dll|bat|cmd|com|sh|bash|ps1|jar|apk|msi|scr|vbs|wsf|py|rb|pl|hta|cgi)$/i;

export interface FileCheck {
  ok: boolean;
  reason?: "type" | "size" | "extension";
}

export function validateUpload(file: File | Blob, kind: keyof typeof ALLOWED_MIME): FileCheck {
  const name = "name" in file ? (file as File).name : "";
  if (name && BLOCKED_EXT.test(name)) return { ok: false, reason: "extension" };
  const type = file.type || "";
  const pattern = ALLOWED_MIME[kind] ?? ALLOWED_MIME.file;
  if (!pattern.test(type)) return { ok: false, reason: "type" };
  const max = MAX_UPLOAD_BYTES[kind] ?? MAX_UPLOAD_BYTES.file;
  if (file.size > max) return { ok: false, reason: "size" };
  return { ok: true };
}

export function uploadErrorMessage(reason: FileCheck["reason"], lang: "en" | "ar", kind: string) {
  const mb = Math.round((MAX_UPLOAD_BYTES[kind] ?? MAX_UPLOAD_BYTES.file) / (1024 * 1024));
  if (reason === "size") {
    return lang === "ar" ? `الحجم الأقصى ${mb} ميجابايت` : `Maximum size is ${mb} MB`;
  }
  return lang === "ar" ? "نوع الملف غير مسموح" : "This file type is not allowed";
}

/* ---------- input schemas ---------- */

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,24}$/, "invalid");

export const fullNameSchema = z.string().trim().min(2).max(60);
export const bioSchema = z.string().trim().max(300);
export const groupNameSchema = z.string().trim().min(2).max(60);
export const messageSchema = z.string().max(4000);

/** At least 10 chars with a mix of letters and numbers. */
export const passwordSchema = z
  .string()
  .min(10)
  .max(128)
  .regex(/[a-z]/i, "letter")
  .regex(/[0-9]/, "digit");

export function passwordProblem(pw: string, lang: "en" | "ar"): string | null {
  if (pw.length < 10) {
    return lang === "ar"
      ? "كلمة السر 10 أحرف على الأقل"
      : "Password must be at least 10 characters";
  }
  if (!/[a-z]/i.test(pw) || !/[0-9]/.test(pw)) {
    return lang === "ar"
      ? "لازم تحتوي على حروف وأرقام"
      : "Password must contain letters and numbers";
  }
  return null;
}

/** Generic, non-leaking error text for anything unexpected. */
export function genericError(lang: "en" | "ar") {
  return lang === "ar" ? "حصل خطأ، حاول تاني" : "Something went wrong. Please try again.";
}
