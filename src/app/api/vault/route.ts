import { json, rejectMutation } from "@/lib/http";
import { validCiphertext, validSalt, eraseVault, readVault, writeVault } from "@/lib/vault-store";
import { personViewer } from "@/lib/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const viewer = await personViewer(request);
  if (viewer instanceof Response) return viewer;
  const row = await readVault(viewer.sub, viewer.stage);
  if (!row) return json({ error: "No wallet yet." }, 404);
  return json(row);
}

export async function PUT(request: Request) {
  const blocked = rejectMutation(request);
  if (blocked) return blocked;
  const viewer = await personViewer(request);
  if (viewer instanceof Response) return viewer;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "The wallet payload could not be read." }, 400);
  }
  if (!body || typeof body !== "object") return json({ error: "The wallet payload could not be read." }, 400);
  const record = body as Record<string, unknown>;
  const salt = validSalt(record.salt);
  const ciphertext = validCiphertext(record.ciphertext);
  const hint = typeof record.hint === "string" ? record.hint.trim().slice(0, 160) : "";
  const expectedVersion = record.expectedVersion;
  if (!salt || !ciphertext || typeof expectedVersion !== "number" || !Number.isInteger(expectedVersion) || expectedVersion < 0) {
    return json({ error: "The wallet payload could not be read." }, 400);
  }
  const result = await writeVault({
    owner: viewer.sub,
    stage: viewer.stage,
    salt,
    hint,
    ciphertext,
    expectedVersion,
  });
  if ("conflict" in result) {
    return json({ error: "This wallet changed somewhere else. Reload it before saving." }, 409);
  }
  return json({ version: result.version });
}

export async function DELETE(request: Request) {
  const blocked = rejectMutation(request);
  if (blocked) return blocked;
  const viewer = await personViewer(request);
  if (viewer instanceof Response) return viewer;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Confirmation is required." }, 400);
  }
  const confirm = body && typeof body === "object" ? (body as { confirm?: unknown }).confirm : null;
  if (confirm !== "ERASE") return json({ error: "Confirmation is required." }, 400);
  await eraseVault(viewer.sub, viewer.stage);
  return new Response(null, { status: 204, headers: { "cache-control": "private, no-store" } });
}
