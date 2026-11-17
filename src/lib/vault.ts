import { clamp } from "./catalog-guards";
import { docType, isDocType, LOCK_MINUTES } from "./catalog";
import type {
  Address,
  Circle,
  DocumentRecord,
  Person,
  SearchHit,
  Secret,
  SharePayload,
  VaultData,
} from "./types";

export function blankVault(): VaultData {
  return {
    v: 1,
    people: [],
    documents: [],
    addresses: [],
    secrets: [],
    settings: { autoLockMinutes: 5, recent: [] },
  };
}

export function newId(): string {
  return crypto.randomUUID();
}

export function circleLabel(circle: Circle): string {
  if (circle === "self") return "You";
  if (circle === "family") return "Family";
  return "Friend";
}

export function personLine(person: Person): string {
  return person.relation.trim() || circleLabel(person.circle);
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  const letters = parts.map((part) => part[0]?.toUpperCase() ?? "").join("");
  return letters || "?";
}

export function personName(vault: VaultData, personId: string): string {
  if (!personId) return "This wallet";
  return vault.people.find((person) => person.id === personId)?.name ?? "Removed person";
}

export function maskValue(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.length <= 4) return "••••";
  return `•••• ${trimmed.slice(-4)}`;
}

export function prettyNumber(type: string, number: string): string {
  const compact = number.replace(/\s+/g, "");
  if (type === "aadhaar" && /^\d{12}$/.test(compact)) {
    return compact.replace(/(\d{4})(?=\d)/g, "$1 ");
  }
  if (type === "pan") return compact.toUpperCase();
  return number.trim();
}

export function numberWarning(type: string, number: string): string | null {
  const compact = number.replace(/\s+/g, "").toUpperCase();
  if (!compact) return null;
  if (type === "aadhaar" && !/^\d{12}$/.test(compact)) {
    return "Aadhaar numbers are 12 digits. A partial number can still be saved.";
  }
  if (type === "pan" && !/^[A-Z]{5}\d{4}[A-Z]$/.test(compact)) {
    return "A PAN is usually five letters, four digits, and a letter.";
  }
  return null;
}

export function pinWarning(pin: string): string | null {
  const compact = pin.replace(/\s+/g, "");
  if (!compact) return null;
  if (!/^\d{6}$/.test(compact)) return "Indian PIN codes are 6 digits.";
  return null;
}

export function daysUntil(iso: string, now = new Date()): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return null;
  const target = Date.UTC(year, month - 1, day);
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((target - today) / 86_400_000);
}

export function formatDate(iso: string): string {
  if (!iso) return "";
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return iso;
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function expiryPhrase(iso: string, now = new Date()): string | null {
  const days = daysUntil(iso, now);
  if (days === null) return null;
  if (days < 0) {
    const ago = Math.abs(days);
    return ago === 1 ? "Expired yesterday" : `Expired ${ago} days ago`;
  }
  if (days === 0) return "Expires today";
  if (days === 1) return "Expires tomorrow";
  return `Expires in ${days} days`;
}

export function formatAddress(address: Address): string {
  const cityLine = [address.city, address.state, address.pin].filter((part) => part.trim()).join(", ");
  return [address.line1, address.line2, address.landmark, cityLine, address.country]
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n");
}

export function safeHttpUrl(value: string): string | null {
  try {
    const url = new URL(value.trim());
    if (url.protocol === "https:" || url.protocol === "http:") return url.toString();
  } catch {
    return null;
  }
  return null;
}

export function isImageData(value: string): boolean {
  return value.startsWith("data:image/jpeg;base64,") || value.startsWith("data:image/png;base64,");
}

export function savePerson(vault: VaultData, person: Person): VaultData {
  const exists = vault.people.some((item) => item.id === person.id);
  const people = exists
    ? vault.people.map((item) => (item.id === person.id ? person : item))
    : [...vault.people, person];
  const next =
    person.circle === "self"
      ? people.map((item) =>
          item.id !== person.id && item.circle === "self" ? { ...item, circle: "family" as const } : item,
        )
      : people;
  return { ...vault, people: next };
}

export function deletePerson(vault: VaultData, id: string): VaultData {
  const removedDocs = new Set(vault.documents.filter((doc) => doc.personId === id).map((doc) => doc.id));
  return {
    ...vault,
    people: vault.people.filter((person) => person.id !== id),
    documents: vault.documents.filter((doc) => doc.personId !== id),
    addresses: vault.addresses.filter((address) => address.personId !== id),
    secrets: vault.secrets.filter((secret) => secret.personId !== id),
    settings: {
      ...vault.settings,
      recent: vault.settings.recent.filter((docId) => !removedDocs.has(docId)),
    },
  };
}

export function saveDocument(vault: VaultData, document: DocumentRecord): VaultData {
  const exists = vault.documents.some((item) => item.id === document.id);
  const documents = exists
    ? vault.documents.map((item) => (item.id === document.id ? document : item))
    : [...vault.documents, document];
  return { ...vault, documents };
}

export function deleteDocument(vault: VaultData, id: string): VaultData {
  return {
    ...vault,
    documents: vault.documents.filter((doc) => doc.id !== id),
    settings: { ...vault.settings, recent: vault.settings.recent.filter((docId) => docId !== id) },
  };
}

export function saveAddress(vault: VaultData, address: Address): VaultData {
  const exists = vault.addresses.some((item) => item.id === address.id);
  let addresses = exists
    ? vault.addresses.map((item) => (item.id === address.id ? address : item))
    : [...vault.addresses, address];
  if (address.primary) {
    addresses = addresses.map((item) =>
      item.personId === address.personId && item.id !== address.id ? { ...item, primary: false } : item,
    );
  }
  return { ...vault, addresses };
}

export function deleteAddress(vault: VaultData, id: string): VaultData {
  return {
    ...vault,
    addresses: vault.addresses.filter((address) => address.id !== id),
    documents: vault.documents.map((doc) => (doc.addressId === id ? { ...doc, addressId: "" } : doc)),
  };
}

export function saveSecret(vault: VaultData, secret: Secret): VaultData {
  const exists = vault.secrets.some((item) => item.id === secret.id);
  const secrets = exists
    ? vault.secrets.map((item) => (item.id === secret.id ? secret : item))
    : [...vault.secrets, secret];
  return { ...vault, secrets };
}

export function deleteSecret(vault: VaultData, id: string): VaultData {
  return { ...vault, secrets: vault.secrets.filter((secret) => secret.id !== id) };
}

export function touchRecent(vault: VaultData, id: string): VaultData {
  if (vault.settings.recent[0] === id) return vault;
  if (!vault.documents.some((doc) => doc.id === id)) return vault;
  const recent = [id, ...vault.settings.recent.filter((item) => item !== id)].slice(0, 6);
  return { ...vault, settings: { ...vault.settings, recent } };
}

export function setAutoLock(vault: VaultData, minutes: number): VaultData {
  const allowed = LOCK_MINUTES.includes(minutes as (typeof LOCK_MINUTES)[number]) ? minutes : 5;
  if (vault.settings.autoLockMinutes === allowed) return vault;
  return { ...vault, settings: { ...vault.settings, autoLockMinutes: allowed } };
}

export function frontCards(vault: VaultData): DocumentRecord[] {
  const favorites = vault.documents.filter((doc) => doc.favorite);
  if (favorites.length > 0) return favorites.slice(0, 6);
  const recent = vault.settings.recent
    .map((id) => vault.documents.find((doc) => doc.id === id))
    .filter((doc): doc is DocumentRecord => Boolean(doc));
  if (recent.length > 0) return recent.slice(0, 6);
  return vault.documents.slice(0, 3);
}

export function expiringDocuments(vault: VaultData, within = 90, now = new Date()): DocumentRecord[] {
  return vault.documents
    .map((doc) => ({ doc, days: daysUntil(doc.expiresOn, now) }))
    .filter((item): item is { doc: DocumentRecord; days: number } => item.days !== null && item.days <= within)
    .sort((a, b) => a.days - b.days)
    .map((item) => item.doc);
}

export function searchVault(vault: VaultData, query: string): SearchHit[] {
  const needle = query.trim().toLowerCase();
  if (needle.length < 2) return [];
  const hits: SearchHit[] = [];
  for (const person of vault.people) {
    const blob = [person.name, person.relation, person.phone, person.email, person.notes, person.bloodGroup]
      .join(" ")
      .toLowerCase();
    if (blob.includes(needle)) {
      hits.push({ kind: "person", id: person.id, title: person.name, detail: personLine(person) });
    }
  }
  for (const doc of vault.documents) {
    const blob = [doc.title, doc.number, doc.nameOnDoc, doc.notes, doc.issuer, docType(doc.type).label, ...Object.values(doc.fields)]
      .join(" ")
      .toLowerCase();
    if (blob.includes(needle)) {
      hits.push({
        kind: "document",
        id: doc.id,
        title: doc.title || docType(doc.type).label,
        detail: personName(vault, doc.personId),
      });
    }
  }
  for (const address of vault.addresses) {
    const blob = formatAddress(address).toLowerCase() + " " + address.label.toLowerCase();
    if (blob.includes(needle)) {
      hits.push({
        kind: "address",
        id: address.id,
        title: `${address.label} · ${personName(vault, address.personId)}`,
        detail: [address.line1, address.city].filter(Boolean).join(", "),
      });
    }
  }
  for (const secret of vault.secrets) {
    const blob = [secret.label, secret.username, secret.url, secret.notes].join(" ").toLowerCase();
    if (blob.includes(needle)) {
      hits.push({
        kind: "secret",
        id: secret.id,
        title: secret.label,
        detail: secret.username || personName(vault, secret.personId),
      });
    }
  }
  return hits.slice(0, 12);
}

export function parseVault(value: unknown): VaultData {
  if (!value || typeof value !== "object") {
    throw new Error("This wallet could not be read.");
  }
  const record = value as Record<string, unknown>;
  const people = take(record.people, 300, parsePerson);
  const personIds = new Set(people.map((person) => person.id));
  const documents = take(record.documents, 800, (item) => parseDocument(item, personIds));
  const addresses = take(record.addresses, 800, (item) => parseAddress(item, personIds));
  const secrets = take(record.secrets, 800, (item) => parseSecret(item, personIds));
  const settings = parseSettings(record.settings, new Set(documents.map((doc) => doc.id)));
  return { v: 1, people, documents, addresses, secrets, settings };
}

export function parseShare(value: unknown): SharePayload {
  if (!value || typeof value !== "object") throw new Error("That share could not be read.");
  const record = value as Record<string, unknown>;
  if (record.kind !== "folio-share") throw new Error("That share could not be read.");
  const people = take(record.people, 40, parsePerson);
  const personIds = new Set(people.map((person) => person.id));
  const expiresAt = text(record.expiresAt, 40);
  if (!expiresAt || Number.isNaN(Date.parse(expiresAt))) throw new Error("That share has no expiry.");
  return {
    v: 1,
    kind: "folio-share",
    title: text(record.title, 120) || "Shared papers",
    note: text(record.note, 1000),
    createdAt: text(record.createdAt, 40),
    expiresAt,
    people,
    documents: take(record.documents, 80, (item) => parseDocument(item, personIds)),
    addresses: take(record.addresses, 80, (item) => parseAddress(item, personIds)),
    secrets: take(record.secrets, 40, (item) => parseSecret(item, personIds)),
  };
}

export function absorbShare(vault: VaultData, payload: SharePayload): VaultData {
  const idMap = new Map<string, string>();
  let next = vault;
  for (const person of payload.people) {
    const id = newId();
    idMap.set(person.id, id);
    next = savePerson(next, {
      ...person,
      id,
      circle: "family",
      relation: person.relation || personLine(person),
      favorite: false,
    });
  }
  const addressMap = new Map<string, string>();
  for (const address of payload.addresses) {
    const personId = idMap.get(address.personId);
    if (!personId) continue;
    const id = newId();
    addressMap.set(address.id, id);
    next = saveAddress(next, { ...address, id, personId, primary: false });
  }
  for (const doc of payload.documents) {
    const personId = idMap.get(doc.personId);
    if (!personId) continue;
    next = saveDocument(next, {
      ...doc,
      id: newId(),
      personId,
      addressId: addressMap.get(doc.addressId) ?? "",
      favorite: false,
      updatedAt: new Date().toISOString(),
    });
  }
  for (const secret of payload.secrets) {
    const personId = secret.personId ? idMap.get(secret.personId) : "";
    if (secret.personId && !personId) continue;
    next = saveSecret(next, {
      ...secret,
      id: newId(),
      personId: personId ?? "",
      updatedAt: new Date().toISOString(),
    });
  }
  return next;
}

function parsePerson(value: unknown): Person | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const id = text(record.id, 80);
  const name = text(record.name, 120);
  if (!id || !name) return null;
  const circle = record.circle === "self" || record.circle === "friend" ? record.circle : "family";
  return {
    id,
    name,
    circle,
    relation: text(record.relation, 80),
    phone: text(record.phone, 40),
    email: text(record.email, 120),
    dob: dateText(record.dob),
    bloodGroup: text(record.bloodGroup, 12),
    allergies: text(record.allergies, 300),
    emergencyContact: text(record.emergencyContact, 200),
    notes: text(record.notes, 4000),
    favorite: record.favorite === true,
    hue: clamp(typeof record.hue === "number" ? record.hue : 150, 0, 360),
  };
}

function parseDocument(value: unknown, people: Set<string>): DocumentRecord | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const id = text(record.id, 80);
  const personId = text(record.personId, 80);
  if (!id || !personId || !people.has(personId)) return null;
  const type = isDocType(String(record.type ?? "")) ? (record.type as DocumentRecord["type"]) : "other";
  const scan = text(record.scan, 500_000);
  return {
    id,
    personId,
    type,
    title: text(record.title, 120),
    number: text(record.number, 80),
    nameOnDoc: text(record.nameOnDoc, 120),
    issuedOn: dateText(record.issuedOn),
    expiresOn: dateText(record.expiresOn),
    issuer: text(record.issuer, 120),
    addressId: text(record.addressId, 80),
    fields: parseFields(record.fields),
    notes: text(record.notes, 4000),
    favorite: record.favorite === true,
    scan: scan.startsWith("data:image/jpeg;base64,") || scan.startsWith("data:image/png;base64,") ? scan : "",
    updatedAt: text(record.updatedAt, 40),
  };
}

function parseAddress(value: unknown, people: Set<string>): Address | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const id = text(record.id, 80);
  const personId = text(record.personId, 80);
  if (!id || !personId || !people.has(personId)) return null;
  return {
    id,
    personId,
    label: text(record.label, 40) || "Home",
    line1: text(record.line1, 160),
    line2: text(record.line2, 160),
    landmark: text(record.landmark, 160),
    city: text(record.city, 80),
    state: text(record.state, 80),
    pin: text(record.pin, 12),
    country: text(record.country, 80) || "India",
    primary: record.primary === true,
  };
}

function parseSecret(value: unknown, people: Set<string>): Secret | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const id = text(record.id, 80);
  const label = text(record.label, 120);
  if (!id || !label) return null;
  const personId = text(record.personId, 80);
  if (personId && !people.has(personId)) return null;
  return {
    id,
    personId,
    label,
    username: text(record.username, 160),
    password: text(record.password, 300),
    url: text(record.url, 300),
    notes: text(record.notes, 2000),
    updatedAt: text(record.updatedAt, 40),
  };
}

function parseSettings(value: unknown, documents: Set<string>): VaultData["settings"] {
  const record = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const minutes = typeof record.autoLockMinutes === "number" ? record.autoLockMinutes : 5;
  const recent = Array.isArray(record.recent)
    ? record.recent.filter((item): item is string => typeof item === "string" && documents.has(item)).slice(0, 6)
    : [];
  return {
    autoLockMinutes: LOCK_MINUTES.includes(minutes as (typeof LOCK_MINUTES)[number]) ? minutes : 5,
    recent,
  };
}

function parseFields(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const fields: Record<string, string> = {};
  for (const [key, field] of Object.entries(value).slice(0, 20)) {
    const name = text(key, 40);
    const fieldValue = text(field, 500);
    if (name && fieldValue) fields[name] = fieldValue;
  }
  return fields;
}

function take<T>(value: unknown, limit: number, map: (item: unknown) => T | null): T[] {
  if (!Array.isArray(value)) return [];
  const parsed: T[] = [];
  for (const item of value.slice(0, limit)) {
    const next = map(item);
    if (next) parsed.push(next);
  }
  return parsed;
}

function text(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

function dateText(value: unknown): string {
  const raw = text(value, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : "";
}
