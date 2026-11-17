import { asArrayBuffer, base64ToBytes, base64UrlToBytes, bytesToBase64, bytesToBase64Url } from "./bytes";
import { parseShare, parseVault } from "./vault";
import type { SharePayload, VaultData } from "./types";

export const KDF_ITERATIONS = 120_000;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function randomSalt(): Uint8Array {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  return salt;
}

export async function deriveKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: asArrayBuffer(salt), iterations: KDF_ITERATIONS, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptJson(key: CryptoKey, value: unknown): Promise<string> {
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const plaintext = encoder.encode(JSON.stringify(value));
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv: asArrayBuffer(iv) }, key, asArrayBuffer(plaintext)),
  );
  const packed = new Uint8Array(iv.length + cipher.length);
  packed.set(iv, 0);
  packed.set(cipher, iv.length);
  return bytesToBase64(packed);
}

export async function decryptJson(key: CryptoKey, payload: string): Promise<unknown> {
  const packed = decodePayload(payload);
  if (packed.length < 13) throw new Error("The sealed data is incomplete.");
  const iv = packed.slice(0, 12);
  const cipher = packed.slice(12);
  try {
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: asArrayBuffer(iv) },
      key,
      asArrayBuffer(cipher),
    );
    return JSON.parse(decoder.decode(plain));
  } catch (error) {
    if (error instanceof DOMException && error.name === "OperationError") {
      throw new Error("That passphrase does not open this.");
    }
    throw new Error("That passphrase does not open this.");
  }
}

function decodePayload(payload: string): Uint8Array {
  return base64ToBytes(payload);
}

export async function openVault(password: string, salt: Uint8Array, payload: string): Promise<VaultData> {
  const key = await deriveKey(password, salt);
  return parseVault(await decryptJson(key, payload));
}

export async function sealShare(password: string, payload: SharePayload): Promise<string> {
  const salt = randomSalt();
  const key = await deriveKey(password, salt);
  const box = await encryptJson(key, payload);
  const packed = JSON.stringify({ s: bytesToBase64(salt), b: box });
  return `FOLIO1.${bytesToBase64Url(encoder.encode(packed))}`;
}

export async function openShare(password: string, code: string): Promise<SharePayload> {
  const trimmed = code.trim();
  if (!trimmed.startsWith("FOLIO1.")) throw new Error("That is not a Folio share code.");
  let packed: { s?: unknown; b?: unknown };
  try {
    packed = JSON.parse(decoder.decode(base64UrlToBytes(trimmed.slice("FOLIO1.".length)))) as {
      s?: unknown;
      b?: unknown;
    };
  } catch {
    throw new Error("That share code is damaged.");
  }
  if (typeof packed.s !== "string" || typeof packed.b !== "string") {
    throw new Error("That share code is damaged.");
  }
  const key = await deriveKey(password, base64ToBytes(packed.s));
  const payload = parseShare(await decryptJson(key, packed.b));
  if (Date.parse(payload.expiresAt) < Date.now()) throw new Error("This share has expired.");
  return payload;
}
