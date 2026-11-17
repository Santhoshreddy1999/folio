import { base64ToBytes } from "./bytes";
import { sql } from "./db";

export const MAX_CIPHERTEXT = 1_800_000;

export type VaultMeta = {
  salt: string;
  hint: string;
  ciphertext: string;
  version: number;
};

type VaultQueryRow = {
  salt: string;
  hint: string;
  ciphertext: string;
  version: number;
};

export async function readVault(owner: string, stage: string): Promise<VaultMeta | null> {
  const rows = await sql<VaultQueryRow>(
    "select salt, hint, ciphertext, version from vaults where owner_sub = $1 and stage = $2",
    [owner, stage],
  );
  return rows[0] ?? null;
}

export async function writeVault(input: {
  owner: string;
  stage: string;
  salt: string;
  hint: string;
  ciphertext: string;
  expectedVersion: number;
}): Promise<{ version: number } | { conflict: true }> {
  if (input.expectedVersion === 0) {
    try {
      await sql(
        "insert into vaults (owner_sub, stage, salt, hint, ciphertext, version) values ($1, $2, $3, $4, $5, 1)",
        [input.owner, input.stage, input.salt, input.hint, input.ciphertext],
      );
      return { version: 1 };
    } catch (error) {
      if (isUnique(error)) return { conflict: true };
      throw error;
    }
  }
  const rows = await sql<{ version: number }>(
    `update vaults
     set salt = $3, hint = $4, ciphertext = $5, version = version + 1, updated_at = now()
     where owner_sub = $1 and stage = $2 and version = $6
     returning version`,
    [input.owner, input.stage, input.salt, input.hint, input.ciphertext, input.expectedVersion],
  );
  const row = rows[0];
  if (!row) return { conflict: true };
  return { version: Number(row.version) };
}

export async function eraseVault(owner: string, stage: string): Promise<void> {
  await sql("delete from vaults where owner_sub = $1 and stage = $2", [owner, stage]);
}

export function validSalt(value: unknown): string | null {
  if (typeof value !== "string" || value.length < 16 || value.length > 64) return null;
  try {
    const bytes = base64ToBytes(value);
    return bytes.length === 16 ? value : null;
  } catch {
    return null;
  }
}

export function validCiphertext(value: unknown): string | null {
  if (typeof value !== "string" || value.length < 20 || value.length > MAX_CIPHERTEXT) return null;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(value)) return null;
  return value;
}

function isUnique(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: string }).code === "23505";
}
