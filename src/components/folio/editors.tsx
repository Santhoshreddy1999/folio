"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ADDRESS_LABELS, BLOOD_GROUPS, DOC_TYPES, docType } from "@/lib/catalog";
import { shrinkImage } from "@/lib/image";
import type { Address, DocumentRecord, Person, Secret } from "@/lib/types";
import {
  deleteAddress,
  deleteDocument,
  deletePerson,
  deleteSecret,
  newId,
  numberWarning,
  pinWarning,
  saveAddress,
  saveDocument,
  savePerson,
  saveSecret,
} from "@/lib/vault";
import { ConfirmDialog, Field, passphraseIssue } from "./bits";
import { useFolio } from "./provider";

const dialogClass = "max-h-[min(88vh,760px)] overflow-y-auto sm:max-w-xl";

export function CreateWalletDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { busy, createWallet } = useFolio();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [hint, setHint] = useState("");
  const issue = password || confirm ? passphraseIssue(password, confirm) : null;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const problem = passphraseIssue(password, confirm);
    if (problem) {
      toast.error(problem);
      return;
    }
    const ok = await createWallet(password, hint);
    if (ok) {
      setPassword("");
      setConfirm("");
      setHint("");
      onOpenChange(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={dialogClass}>
        <DialogHeader>
          <DialogTitle>Create your wallet</DialogTitle>
          <DialogDescription>
            Pick a passphrase you can remember. Folio seals everything in this browser before saving it, and cannot reset the passphrase if you forget it.
          </DialogDescription>
        </DialogHeader>
        <form className="grid gap-3" onSubmit={(event) => void onSubmit(event)}>
          <Field label="Passphrase" hint={issue ?? "A short private sentence works well."}>
            <Input type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
          </Field>
          <Field label="Repeat passphrase">
            <Input type="password" autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} required />
          </Field>
          <Field label="Hint" hint="The hint is stored unlocked, so keep it vague. Never put the passphrase itself here.">
            <Input value={hint} maxLength={160} onChange={(event) => setHint(event.target.value)} placeholder="The city we never spell" />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Not now
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Sealing…" : "Seal my wallet"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ImportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { busy, importBackup, ownsVault } = useFolio();
  const [password, setPassword] = useState("");
  const [file, setFile] = useState<File | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!file) {
      toast.error("Choose a Folio backup file.");
      return;
    }
    const ok = await importBackup(file, password);
    if (ok) {
      setPassword("");
      setFile(null);
      onOpenChange(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={dialogClass}>
        <DialogHeader>
          <DialogTitle>Restore a backup</DialogTitle>
          <DialogDescription>
            {ownsVault
              ? "This replaces the wallet saved on this account with the backup. The backup passphrase is the one that opens the file."
              : "Open a backup you downloaded earlier. It becomes the wallet on this account."}
          </DialogDescription>
        </DialogHeader>
        <form className="grid gap-3" onSubmit={(event) => void onSubmit(event)}>
          <Field label="Backup file">
            <Input
              type="file"
              accept="application/json,.json"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
          </Field>
          <Field label="Backup passphrase">
            <Input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Opening…" : "Restore"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function PersonEditor({
  open,
  person,
  onOpenChange,
}: {
  open: boolean;
  person: Person | null;
  onOpenChange: (open: boolean) => void;
}) {
  const { vault, patch, go } = useFolio();
  const preferSelf = !vault?.people.some((item) => item.circle === "self");
  const [draft, setDraft] = useState<Person>(() => person ?? blankPerson(preferSelf));
  const [confirming, setConfirming] = useState(false);

  function set<K extends keyof Person>(key: K, value: Person[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!draft.name.trim()) {
      toast.error("Add a name.");
      return;
    }
    const saved = { ...draft, name: draft.name.trim() };
    patch((vault) => savePerson(vault, saved));
    onOpenChange(false);
    if (!person) go({ name: "person", id: saved.id });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setDraft(person ?? blankPerson(preferSelf));
        onOpenChange(next);
      }}
    >
      <DialogContent className={dialogClass}>
        <DialogHeader>
          <DialogTitle>{person ? "Edit person" : "Add a person"}</DialogTitle>
          <DialogDescription>You, family, or a friend. Their cards and addresses stay attached to them.</DialogDescription>
        </DialogHeader>
        <form className="grid gap-3" onSubmit={onSubmit}>
          <Field label="Name">
            <Input value={draft.name} onChange={(event) => set("name", event.target.value)} required />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Whose wallet">
              <Select
                value={draft.circle}
                items={{ self: "Me", family: "Family", friend: "Friend" }}
                onValueChange={(value) => {
                  if (value === "self" || value === "family" || value === "friend") set("circle", value);
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="self">Me</SelectItem>
                  <SelectItem value="family">Family</SelectItem>
                  <SelectItem value="friend">Friend</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Relation" hint="Spouse, parent, colleague.">
              <Input value={draft.relation} onChange={(event) => set("relation", event.target.value)} placeholder="Spouse" />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Phone">
              <Input type="tel" value={draft.phone} onChange={(event) => set("phone", event.target.value)} />
            </Field>
            <Field label="Email">
              <Input type="email" value={draft.email} onChange={(event) => set("email", event.target.value)} />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Date of birth">
              <Input type="date" value={draft.dob} onChange={(event) => set("dob", event.target.value)} />
            </Field>
            <Field label="Blood group">
              <Select
                value={draft.bloodGroup || "unset"}
                items={{ unset: "Not set", ...Object.fromEntries(BLOOD_GROUPS.map((group) => [group, group])) }}
                onValueChange={(value) => set("bloodGroup", value && value !== "unset" ? value : "")}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unset">Not set</SelectItem>
                  {BLOOD_GROUPS.map((group) => (
                    <SelectItem key={group} value={group}>
                      {group}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <Field label="Allergies">
            <Input value={draft.allergies} onChange={(event) => set("allergies", event.target.value)} placeholder="None known" />
          </Field>
          <Field label="Emergency contact">
            <Input value={draft.emergencyContact} onChange={(event) => set("emergencyContact", event.target.value)} placeholder="Name and phone" />
          </Field>
          <Field label="Notes">
            <Textarea value={draft.notes} onChange={(event) => set("notes", event.target.value)} />
          </Field>
          <DialogFooter>
            {person ? (
              <Button type="button" variant="destructive" className="sm:mr-auto" onClick={() => setConfirming(true)}>
                Remove
              </Button>
            ) : null}
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">Save person</Button>
          </DialogFooter>
        </form>
        {person ? (
          <RemovePerson
            open={confirming}
            name={person.name}
            onOpenChange={setConfirming}
            onConfirm={() => {
              patch((vault) => deletePerson(vault, person.id));
              onOpenChange(false);
              go({ name: "people" });
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function RemovePerson({
  open,
  name,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  name: string;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Remove ${name}?`}
      body="Their cards, addresses, and logins are removed from this wallet too."
      confirmLabel="Remove"
      onConfirm={onConfirm}
    />
  );
}

function blankPerson(preferSelf = false): Person {
  return {
    id: newId(),
    name: "",
    circle: preferSelf ? "self" : "family",
    relation: preferSelf ? "You" : "",
    phone: "",
    email: "",
    dob: "",
    bloodGroup: "",
    allergies: "",
    emergencyContact: "",
    notes: "",
    favorite: false,
    hue: Math.floor(Math.random() * 360),
  };
}

export function DocumentEditor({
  open,
  document,
  presetPersonId,
  onOpenChange,
}: {
  open: boolean;
  document: DocumentRecord | null;
  presetPersonId?: string;
  onOpenChange: (open: boolean) => void;
}) {
  const { vault, patch, go } = useFolio();
  const [draft, setDraft] = useState<DocumentRecord>(() => document ?? blankDocument(presetPersonId ?? vault?.people[0]?.id ?? ""));
  const [confirming, setConfirming] = useState(false);
  const people = vault?.people ?? [];
  const addresses = (vault?.addresses ?? []).filter((address) => address.personId === draft.personId);
  const typeInfo = docType(draft.type);
  const warning = numberWarning(draft.type, draft.number);

  function set<K extends keyof DocumentRecord>(key: K, value: DocumentRecord[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!draft.personId) {
      toast.error("Add a person before adding a card.");
      return;
    }
    const saved = {
      ...draft,
      title: draft.title.trim() || typeInfo.label,
      updatedAt: new Date().toISOString(),
    };
    patch((current) => saveDocument(current, saved));
    onOpenChange(false);
    if (!document) go({ name: "document", id: saved.id });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setDraft(document ?? blankDocument(presetPersonId ?? people[0]?.id ?? ""));
        onOpenChange(next);
      }}
    >
      <DialogContent className={dialogClass}>
        <DialogHeader>
          <DialogTitle>{document ? "Edit card" : "Add a card"}</DialogTitle>
          <DialogDescription>
            A personal record of a document you already hold. Folio does not check it with any government office.
          </DialogDescription>
        </DialogHeader>
        {people.length === 0 ? (
          <p className="text-sm text-muted-foreground">Add yourself or someone else first, then attach a card to them.</p>
        ) : (
          <form className="grid gap-3" onSubmit={onSubmit}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Person">
                <Select
                  value={draft.personId}
                  items={Object.fromEntries(people.map((person) => [person.id, person.name]))}
                  onValueChange={(value) => {
                    if (value) setDraft((current) => ({ ...current, personId: value, addressId: "" }));
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {people.map((person) => (
                      <SelectItem key={person.id} value={person.id}>
                        {person.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Kind">
                <Select
                  value={draft.type}
                  items={Object.fromEntries(DOC_TYPES.map((type) => [type.id, type.label]))}
                  onValueChange={(value) => {
                    const next = DOC_TYPES.find((type) => type.id === value);
                    if (!next) return;
                    setDraft((current) => ({
                      ...current,
                      type: next.id,
                      title: current.title === docType(current.type).label || current.title === "" ? next.label : current.title,
                    }));
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DOC_TYPES.map((type) => (
                      <SelectItem key={type.id} value={type.id}>
                        {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <Field label="Title">
              <Input value={draft.title} onChange={(event) => set("title", event.target.value)} placeholder={typeInfo.label} />
            </Field>
            <Field label={typeInfo.numberLabel} hint={warning ?? typeInfo.numberHint}>
              <Input value={draft.number} onChange={(event) => set("number", event.target.value)} autoComplete="off" />
            </Field>
            <Field label="Name on the document">
              <Input value={draft.nameOnDoc} onChange={(event) => set("nameOnDoc", event.target.value)} />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Issued">
                <Input type="date" value={draft.issuedOn} onChange={(event) => set("issuedOn", event.target.value)} />
              </Field>
              <Field label="Expires">
                <Input type="date" value={draft.expiresOn} onChange={(event) => set("expiresOn", event.target.value)} />
              </Field>
            </div>
            <Field label="Issuer">
              <Input value={draft.issuer} onChange={(event) => set("issuer", event.target.value)} />
            </Field>
            {typeInfo.fields.map((field) => (
              <Field key={field.key} label={field.label}>
                <Input
                  value={draft.fields[field.key] ?? ""}
                  placeholder={field.placeholder}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      fields: { ...current.fields, [field.key]: event.target.value },
                    }))
                  }
                />
              </Field>
            ))}
            <Field label="Linked address">
              <Select
                value={draft.addressId || "none"}
                items={{ none: "None", ...Object.fromEntries(addresses.map((address) => [address.id, `${address.label} · ${address.city}`])) }}
                onValueChange={(value) => set("addressId", value && value !== "none" ? value : "")}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {addresses.map((address) => (
                    <SelectItem key={address.id} value={address.id}>
                      {address.label} · {address.city || address.line1}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Scan" hint="A photo stays inside the sealed wallet. Keep it small.">
              <Input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  void shrinkImage(file)
                    .then((scan) => set("scan", scan))
                    .catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Could not add that photo."));
                }}
              />
            </Field>
            {draft.scan ? (
              <button type="button" className="text-left text-sm text-muted-foreground underline" onClick={() => set("scan", "")}>
                Remove scan
              </button>
            ) : null}
            <Field label="Notes">
              <Textarea value={draft.notes} onChange={(event) => set("notes", event.target.value)} />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={draft.favorite} onCheckedChange={(checked) => set("favorite", checked)} />
              Pin to the front of the wallet
            </label>
            <DialogFooter>
              {document ? (
                <Button type="button" variant="destructive" className="sm:mr-auto" onClick={() => setConfirming(true)}>
                  Remove
                </Button>
              ) : null}
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit">Save card</Button>
            </DialogFooter>
          </form>
        )}
        {document ? (
          <ConfirmDialog
            open={confirming}
            onOpenChange={setConfirming}
            title="Remove this card?"
            body="The record leaves this wallet. A backup you already downloaded is unchanged."
            confirmLabel="Remove card"
            onConfirm={() => {
              patch((current) => deleteDocument(current, document.id));
              onOpenChange(false);
              go({ name: "wallet" });
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function blankDocument(personId: string): DocumentRecord {
  return {
    id: newId(),
    personId,
    type: "aadhaar",
    title: "Aadhaar",
    number: "",
    nameOnDoc: "",
    issuedOn: "",
    expiresOn: "",
    issuer: "",
    addressId: "",
    fields: {},
    notes: "",
    favorite: false,
    scan: "",
    updatedAt: new Date().toISOString(),
  };
}

export function AddressEditor({
  open,
  address,
  presetPersonId,
  onOpenChange,
}: {
  open: boolean;
  address: Address | null;
  presetPersonId?: string;
  onOpenChange: (open: boolean) => void;
}) {
  const { vault, patch } = useFolio();
  const people = vault?.people ?? [];
  const [draft, setDraft] = useState<Address>(() => address ?? blankAddress(presetPersonId ?? people[0]?.id ?? ""));
  const [confirming, setConfirming] = useState(false);

  function set<K extends keyof Address>(key: K, value: Address[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!draft.personId) {
      toast.error("Choose who lives here.");
      return;
    }
    if (!draft.line1.trim() && !draft.city.trim()) {
      toast.error("Add a street or a city.");
      return;
    }
    patch((current) => saveAddress(current, draft));
    onOpenChange(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setDraft(address ?? blankAddress(presetPersonId ?? people[0]?.id ?? ""));
        onOpenChange(next);
      }}
    >
      <DialogContent className={dialogClass}>
        <DialogHeader>
          <DialogTitle>{address ? "Edit address" : "Add an address"}</DialogTitle>
          <DialogDescription>Home, work, permanent, or anywhere else you get asked for.</DialogDescription>
        </DialogHeader>
        {people.length === 0 ? (
          <p className="text-sm text-muted-foreground">Add a person first, then save an address for them.</p>
        ) : (
          <form className="grid gap-3" onSubmit={onSubmit}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Person">
                <Select
                  value={draft.personId}
                  items={Object.fromEntries(people.map((person) => [person.id, person.name]))}
                  onValueChange={(value) => {
                    if (value) set("personId", value);
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {people.map((person) => (
                      <SelectItem key={person.id} value={person.id}>
                        {person.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Label">
                <Select
                  value={draft.label}
                  items={Object.fromEntries(ADDRESS_LABELS.map((label) => [label, label]))}
                  onValueChange={(value) => {
                    if (value) set("label", value);
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ADDRESS_LABELS.map((label) => (
                      <SelectItem key={label} value={label}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <Field label="Address line">
              <Input value={draft.line1} onChange={(event) => set("line1", event.target.value)} />
            </Field>
            <Field label="Line 2">
              <Input value={draft.line2} onChange={(event) => set("line2", event.target.value)} />
            </Field>
            <Field label="Landmark">
              <Input value={draft.landmark} onChange={(event) => set("landmark", event.target.value)} />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="City">
                <Input value={draft.city} onChange={(event) => set("city", event.target.value)} />
              </Field>
              <Field label="State">
                <Input value={draft.state} onChange={(event) => set("state", event.target.value)} />
              </Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="PIN code" hint={pinWarning(draft.pin)}>
                <Input value={draft.pin} onChange={(event) => set("pin", event.target.value)} inputMode="numeric" />
              </Field>
              <Field label="Country">
                <Input value={draft.country} onChange={(event) => set("country", event.target.value)} />
              </Field>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={draft.primary} onCheckedChange={(checked) => set("primary", checked)} />
              Primary address for this person
            </label>
            <DialogFooter>
              {address ? (
                <Button type="button" variant="destructive" className="sm:mr-auto" onClick={() => setConfirming(true)}>
                  Remove
                </Button>
              ) : null}
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit">Save address</Button>
            </DialogFooter>
          </form>
        )}
        {address ? (
          <ConfirmDialog
            open={confirming}
            onOpenChange={setConfirming}
            title="Remove this address?"
            body="Cards that pointed here will keep their other details."
            confirmLabel="Remove address"
            onConfirm={() => {
              patch((current) => deleteAddress(current, address.id));
              onOpenChange(false);
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function blankAddress(personId: string): Address {
  return {
    id: newId(),
    personId,
    label: "Home",
    line1: "",
    line2: "",
    landmark: "",
    city: "",
    state: "",
    pin: "",
    country: "India",
    primary: false,
  };
}

export function SecretEditor({
  open,
  secret,
  presetPersonId,
  onOpenChange,
}: {
  open: boolean;
  secret: Secret | null;
  presetPersonId?: string;
  onOpenChange: (open: boolean) => void;
}) {
  const { vault, patch } = useFolio();
  const people = vault?.people ?? [];
  const [draft, setDraft] = useState<Secret>(() => secret ?? blankSecret(presetPersonId ?? ""));
  const [confirming, setConfirming] = useState(false);

  function set<K extends keyof Secret>(key: K, value: Secret[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!draft.label.trim()) {
      toast.error("Name this login.");
      return;
    }
    patch((current) => saveSecret(current, { ...draft, label: draft.label.trim(), updatedAt: new Date().toISOString() }));
    onOpenChange(false);
  }

  const personItems = { none: "This wallet", ...Object.fromEntries(people.map((person) => [person.id, person.name])) };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setDraft(secret ?? blankSecret(presetPersonId ?? ""));
        onOpenChange(next);
      }}
    >
      <DialogContent className={dialogClass}>
        <DialogHeader>
          <DialogTitle>{secret ? "Edit login" : "Add a login"}</DialogTitle>
          <DialogDescription>Portal passwords stay in the same sealed wallet as the documents. Folio does not sign in anywhere for you.</DialogDescription>
        </DialogHeader>
        <form className="grid gap-3" onSubmit={onSubmit}>
          <Field label="Name">
            <Input value={draft.label} onChange={(event) => set("label", event.target.value)} placeholder="Income tax portal" required />
          </Field>
          <Field label="Belongs to">
            <Select
              value={draft.personId || "none"}
              items={personItems}
              onValueChange={(value) => set("personId", value && value !== "none" ? value : "")}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">This wallet</SelectItem>
                {people.map((person) => (
                  <SelectItem key={person.id} value={person.id}>
                    {person.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Username">
            <Input value={draft.username} autoComplete="off" onChange={(event) => set("username", event.target.value)} />
          </Field>
          <Field label="Password">
            <Input type="password" value={draft.password} autoComplete="new-password" onChange={(event) => set("password", event.target.value)} />
          </Field>
          <Field label="Website" hint="Only http and https links are opened.">
            <Input value={draft.url} placeholder="https://" onChange={(event) => set("url", event.target.value)} />
          </Field>
          <Field label="Notes">
            <Textarea value={draft.notes} onChange={(event) => set("notes", event.target.value)} />
          </Field>
          <DialogFooter>
            {secret ? (
              <Button type="button" variant="destructive" className="sm:mr-auto" onClick={() => setConfirming(true)}>
                Remove
              </Button>
            ) : null}
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">Save login</Button>
          </DialogFooter>
        </form>
        {secret ? (
          <ConfirmDialog
            open={confirming}
            onOpenChange={setConfirming}
            title="Remove this login?"
            body="The password is deleted from this wallet."
            confirmLabel="Remove login"
            onConfirm={() => {
              patch((current) => deleteSecret(current, secret.id));
              onOpenChange(false);
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function blankSecret(personId: string): Secret {
  return {
    id: newId(),
    personId,
    label: "",
    username: "",
    password: "",
    url: "",
    notes: "",
    updatedAt: new Date().toISOString(),
  };
}
