import type { DocTypeId } from "./catalog";

export type Circle = "self" | "family" | "friend";

export type Person = {
  id: string;
  name: string;
  circle: Circle;
  relation: string;
  phone: string;
  email: string;
  dob: string;
  bloodGroup: string;
  allergies: string;
  emergencyContact: string;
  notes: string;
  favorite: boolean;
  hue: number;
};

export type DocumentRecord = {
  id: string;
  personId: string;
  type: DocTypeId;
  title: string;
  number: string;
  nameOnDoc: string;
  issuedOn: string;
  expiresOn: string;
  issuer: string;
  addressId: string;
  fields: Record<string, string>;
  notes: string;
  favorite: boolean;
  scan: string;
  updatedAt: string;
};

export type Address = {
  id: string;
  personId: string;
  label: string;
  line1: string;
  line2: string;
  landmark: string;
  city: string;
  state: string;
  pin: string;
  country: string;
  primary: boolean;
};

export type Secret = {
  id: string;
  personId: string;
  label: string;
  username: string;
  password: string;
  url: string;
  notes: string;
  updatedAt: string;
};

export type VaultSettings = {
  autoLockMinutes: number;
  recent: string[];
};

export type VaultData = {
  v: 1;
  people: Person[];
  documents: DocumentRecord[];
  addresses: Address[];
  secrets: Secret[];
  settings: VaultSettings;
};

export type SharePayload = {
  v: 1;
  kind: "folio-share";
  title: string;
  note: string;
  createdAt: string;
  expiresAt: string;
  people: Person[];
  documents: DocumentRecord[];
  addresses: Address[];
  secrets: Secret[];
};

export type SearchHit = {
  kind: "person" | "document" | "address" | "secret";
  id: string;
  title: string;
  detail: string;
};
