import assert from "node:assert/strict";
import { test } from "node:test";
import { decryptJson, deriveKey, encryptJson, openShare, randomSalt, sealShare } from "./crypto";
import type { SharePayload } from "./types";

test("a vault round-trips and rejects the wrong passphrase", async () => {
  const salt = randomSalt();
  const key = await deriveKey("correct horse battery", salt);
  const box = await encryptJson(key, { v: 1, hello: "world" });
  const opened = await decryptJson(await deriveKey("correct horse battery", salt), box);
  assert.deepEqual(opened, { v: 1, hello: "world" });
  await assert.rejects(async () => decryptJson(await deriveKey("wrong passphrase", salt), box), /does not open/);
});

test("a share opens only with its own passphrase and expiry", async () => {
  const payload: SharePayload = {
    v: 1,
    kind: "folio-share",
    title: "Meera",
    note: "For the hospital desk",
    createdAt: "2026-11-17T00:00:00.000Z",
    expiresAt: "2099-01-01T00:00:00.000Z",
    people: [],
    documents: [],
    addresses: [],
    secrets: [],
  };
  const code = await sealShare("share-secret", payload);
  assert.ok(code.startsWith("FOLIO1."));
  const opened = await openShare("share-secret", code);
  assert.equal(opened.title, "Meera");
  await assert.rejects(() => openShare("another-secret", code), /does not open/);
});
