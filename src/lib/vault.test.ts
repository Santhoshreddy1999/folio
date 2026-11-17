import assert from "node:assert/strict";
import { test } from "node:test";
import { sampleVault } from "./sample";
import {
  blankVault,
  daysUntil,
  deletePerson,
  expiringDocuments,
  maskValue,
  numberWarning,
  parseVault,
  savePerson,
} from "./vault";

test("masking keeps only the last four characters", () => {
  assert.equal(maskValue("0000 1111 2222"), "•••• 2222");
  assert.equal(maskValue("abc"), "••••");
});

test("aadhaar length is a soft warning", () => {
  assert.equal(numberWarning("aadhaar", "000011112222"), null);
  assert.match(numberWarning("aadhaar", "123") ?? "", /12 digits/);
});

test("deleting a person removes their papers and addresses", () => {
  const vault = deletePerson(sampleVault(), "sample-aarav");
  assert.equal(vault.people.some((person) => person.id === "sample-aarav"), false);
  assert.equal(vault.documents.some((doc) => doc.personId === "sample-aarav"), false);
  assert.equal(vault.addresses.some((address) => address.personId === "sample-aarav"), false);
  assert.equal(vault.secrets.some((secret) => secret.personId === "sample-aarav"), false);
  assert.equal(vault.people.some((person) => person.id === "sample-meera"), true);
});

test("a second self profile becomes the only self", () => {
  const vault = savePerson(blankVault(), {
    id: "a",
    name: "One",
    circle: "self",
    relation: "",
    phone: "",
    email: "",
    dob: "",
    bloodGroup: "",
    allergies: "",
    emergencyContact: "",
    notes: "",
    favorite: false,
    hue: 10,
  });
  const next = savePerson(vault, {
    id: "b",
    name: "Two",
    circle: "self",
    relation: "",
    phone: "",
    email: "",
    dob: "",
    bloodGroup: "",
    allergies: "",
    emergencyContact: "",
    notes: "",
    favorite: false,
    hue: 20,
  });
  assert.equal(next.people.find((person) => person.id === "a")?.circle, "family");
  assert.equal(next.people.find((person) => person.id === "b")?.circle, "self");
});

test("expiry uses calendar days in UTC", () => {
  const now = new Date("2026-11-17T18:00:00.000Z");
  assert.equal(daysUntil("2026-12-28", now), 41);
  const soon = expiringDocuments(sampleVault(), 90, now).map((doc) => doc.id);
  assert.deepEqual(soon, ["sample-passport"]);
});

test("parsed vaults drop junk and keep real records", () => {
  const parsed = parseVault({
    people: [{ id: "p1", name: "Ada", circle: "friend", hue: 9999 }, { name: "" }],
    documents: [{ id: "d1", personId: "p1", type: "nope", number: "1" }, { id: "d2", personId: "missing" }],
    settings: { autoLockMinutes: 15, recent: ["d1", "nope"] },
  });
  assert.equal(parsed.people.length, 1);
  assert.equal(parsed.people[0]?.hue, 360);
  assert.equal(parsed.documents[0]?.type, "other");
  assert.deepEqual(parsed.settings.recent, ["d1"]);
  assert.equal(parsed.settings.autoLockMinutes, 15);
});
