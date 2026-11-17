"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  HeartPulse,
  Plus,
  Star,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { DOC_TYPES, LOCK_MINUTES, docType } from "@/lib/catalog";
import { openShare, sealShare } from "@/lib/crypto";
import type { DocumentRecord, SharePayload } from "@/lib/types";
import {
  absorbShare,
  circleLabel,
  expiryPhrase,
  expiringDocuments,
  formatAddress,
  formatDate,
  frontCards,
  initials,
  isImageData,
  maskValue,
  personLine,
  personName,
  prettyNumber,
  safeHttpUrl,
  saveDocument,
  searchVault,
  setAutoLock,
  touchRecent,
} from "@/lib/vault";
import { CopyRow, EmptyState, Field, copyText, downloadText, passphraseIssue } from "./bits";
import { AddressEditor, DocumentEditor, ImportDialog, PersonEditor, SecretEditor } from "./editors";
import { useFolio } from "./provider";

export function ScreenRouter() {
  const { view, vault } = useFolio();
  if (!vault) return null;
  if (view.name === "home") return <HomeScreen />;
  if (view.name === "wallet") return <WalletScreen />;
  if (view.name === "people") return <PeopleScreen />;
  if (view.name === "person") return <PersonScreen id={view.id} />;
  if (view.name === "document") return <DocumentScreen id={view.id} />;
  if (view.name === "addresses") return <AddressesScreen />;
  if (view.name === "keys") return <KeysScreen />;
  if (view.name === "share") return <ShareScreen />;
  if (view.name === "settings") return <SettingsScreen />;
  return <EmergencyScreen personId={view.personId} />;
}

function HomeScreen() {
  const { vault, go } = useFolio();
  if (!vault) return null;
  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const self = vault.people.find((person) => person.circle === "self");
  const name = self?.name.split(" ")[0];
  const cards = frontCards(vault);
  const expiring = expiringDocuments(vault);
  const emergency = vault.people.find((person) => person.bloodGroup || person.allergies || person.emergencyContact);

  return (
    <div className="grid gap-6">
      <div>
        <p className="text-sm text-[var(--brass)]" suppressHydrationWarning>{hello}{name ? `, ${name}` : ""}</p>
        <h1 className="mt-1 font-heading text-4xl tracking-tight sm:text-5xl">The papers in your pocket.</h1>
      </div>
      <section>
        <div className="mb-3 flex items-end justify-between gap-3">
          <h2 className="font-heading text-2xl">Front of the wallet</h2>
          <Button variant="outline" onClick={() => go({ name: "wallet" })}>
            All cards
          </Button>
        </div>
        {cards.length === 0 ? (
          <EmptyState
            title="Nothing pinned yet"
            body="Add yourself, then the card you get asked for most. Pin it and it sits here."
            action={<Button onClick={() => go({ name: "people" })}>Add yourself</Button>}
          />
        ) : (
          <div className="flex gap-4 overflow-x-auto pb-2">
            {cards.map((doc) => (
              <DocCard key={doc.id} doc={doc} />
            ))}
          </div>
        )}
      </section>
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="People" value={vault.people.length} onClick={() => go({ name: "people" })} />
        <Stat label="Cards" value={vault.documents.length} onClick={() => go({ name: "wallet" })} />
        <Stat label="Addresses" value={vault.addresses.length} onClick={() => go({ name: "addresses" })} />
        <Stat label="Expiring" value={expiring.length} onClick={() => go({ name: "wallet" })} />
      </section>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="panel">
          <h2 className="font-heading text-2xl">Needs a look</h2>
          {expiring.length === 0 ? (
            <p className="mt-3 text-sm leading-6 text-muted-foreground">Nothing expires in the next 90 days. Add an expiry when a card has one.</p>
          ) : (
            <ul className="mt-3 divide-y divide-white/10">
              {expiring.map((doc) => (
                <li key={doc.id}>
                  <button type="button" className="flex w-full items-center justify-between gap-3 py-3 text-left" onClick={() => go({ name: "document", id: doc.id })}>
                    <span>
                      <span className="block font-medium">{doc.title || docType(doc.type).label}</span>
                      <span className="text-sm text-muted-foreground">{personName(vault, doc.personId)}</span>
                    </span>
                    <Badge variant={(daysTone(doc.expiresOn) === "bad" ? "destructive" : "secondary")}>{expiryPhrase(doc.expiresOn)}</Badge>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="panel">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-heading text-2xl">People</h2>
            <Button variant="ghost" onClick={() => go({ name: "people" })}>See all</Button>
          </div>
          {vault.people.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">Family and friends live here beside your own papers.</p>
          ) : (
            <ul className="mt-3 grid gap-2">
              {vault.people.slice(0, 4).map((person) => (
                <li key={person.id}>
                  <button type="button" className="flex w-full items-center gap-3 rounded-2xl px-1 py-2 text-left hover:bg-white/5" onClick={() => go({ name: "person", id: person.id })}>
                    <Avatar name={person.name} hue={person.hue} />
                    <span>
                      <span className="block font-medium">{person.name}</span>
                      <span className="text-sm text-muted-foreground">{personLine(person)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {emergency ? (
            <Button className="mt-4" variant="outline" onClick={() => go({ name: "emergency", personId: emergency.id })}>
              <HeartPulse /> Emergency card
            </Button>
          ) : null}
        </section>
      </div>
    </div>
  );
}

function Stat({ label, value, onClick }: { label: string; value: number; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="rounded-3xl border border-white/10 bg-white/5 px-4 py-4 text-left transition hover:bg-white/8">
      <span className="block font-heading text-4xl text-[var(--brass)]">{value}</span>
      <span className="text-sm text-muted-foreground">{label}</span>
    </button>
  );
}

export function DocCard({ doc }: { doc: DocumentRecord }) {
  const { vault, go, patch } = useFolio();
  if (!vault) return null;
  const type = docType(doc.type);
  const phrase = expiryPhrase(doc.expiresOn);
  return (
    <article className="doc-card" data-type={doc.type}>
      <button type="button" className="doc-card-open" aria-label={`Open ${doc.title || type.label}`} onClick={() => go({ name: "document", id: doc.id })} />
      <div className="relative z-10 flex items-start justify-between gap-3">
        <p className="text-[0.68rem] tracking-[0.16em] uppercase opacity-70">Personal record · {type.label}</p>
        <button
          type="button"
          className="relative z-20 rounded-full p-1"
          aria-label={doc.favorite ? "Unpin card" : "Pin card"}
          onClick={() => patch((current) => saveDocument(current, { ...doc, favorite: !doc.favorite }))}
        >
          <Star className={doc.favorite ? "fill-current" : ""} />
        </button>
      </div>
      <h3 className="relative z-10 mt-4 font-heading text-2xl leading-none">{doc.nameOnDoc || personName(vault, doc.personId)}</h3>
      <p className="relative z-10 mt-3 font-mono text-lg tracking-wide">{doc.number ? maskValue(prettyNumber(doc.type, doc.number)) : "No number yet"}</p>
      <p className="relative z-10 mt-5 flex items-center justify-between text-sm opacity-80">
        <span>{personName(vault, doc.personId)}</span>
        <span>{phrase ?? (doc.expiresOn ? formatDate(doc.expiresOn) : "No expiry")}</span>
      </p>
    </article>
  );
}

function WalletScreen() {
  const { vault } = useFolio();
  const [type, setType] = useState("all");
  const [personId, setPersonId] = useState("all");
  const [adding, setAdding] = useState(false);
  if (!vault) return null;
  const docs = vault.documents.filter((doc) => (type === "all" || doc.type === type) && (personId === "all" || doc.personId === personId));
  const typeItems = { all: "All kinds", ...Object.fromEntries(DOC_TYPES.map((item) => [item.id, item.label])) };
  const personItems = { all: "Everyone", ...Object.fromEntries(vault.people.map((person) => [person.id, person.name])) };
  return (
    <div className="grid gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-4xl">Cards</h1>
          <p className="mt-1 max-w-xl text-sm leading-6 text-muted-foreground">Aadhaar, PAN, passport, licence, and the rest. Numbers stay masked until you open a card.</p>
        </div>
        <Button onClick={() => setAdding(true)}>
          <Plus /> Add a card
        </Button>
      </header>
      <div className="flex flex-wrap gap-2">
        <Select value={type} items={typeItems} onValueChange={(value) => setType(value ?? "all")}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All kinds</SelectItem>
            {DOC_TYPES.map((item) => (
              <SelectItem key={item.id} value={item.id}>{item.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={personId} items={personItems} onValueChange={(value) => setPersonId(value ?? "all")}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Everyone</SelectItem>
            {vault.people.map((person) => (
              <SelectItem key={person.id} value={person.id}>{person.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {docs.length === 0 ? (
        <EmptyState title="No cards in this pocket" body="Add a document you already have. Folio keeps the details you type. It is not an official copy." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {docs.map((doc) => (
            <DocCard key={doc.id} doc={doc} />
          ))}
        </div>
      )}
      <DocumentEditor open={adding} document={null} onOpenChange={setAdding} />
    </div>
  );
}

function PeopleScreen() {
  const { vault, go } = useFolio();
  const [adding, setAdding] = useState(false);
  if (!vault) return null;
  return (
    <div className="grid gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-4xl">People</h1>
          <p className="mt-1 text-sm text-muted-foreground">You, family, and friends, each with their own cards.</p>
        </div>
        <Button onClick={() => setAdding(true)}>
          <Plus /> Add a person
        </Button>
      </header>
      {vault.people.length === 0 ? (
        <EmptyState title="Start with yourself" body="Add your name, then the documents you reach for. Family and friends can have their own pockets in the same wallet." action={<Button onClick={() => setAdding(true)}>Add yourself</Button>} />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {vault.people.map((person) => {
            const cards = vault.documents.filter((doc) => doc.personId === person.id).length;
            const places = vault.addresses.filter((address) => address.personId === person.id).length;
            return (
              <li key={person.id}>
                <button type="button" className="panel flex w-full items-center gap-4 text-left" onClick={() => go({ name: "person", id: person.id })}>
                  <Avatar name={person.name} hue={person.hue} />
                  <span className="min-w-0">
                    <span className="block truncate font-heading text-2xl">{person.name}</span>
                    <span className="text-sm text-muted-foreground">{personLine(person)} · {circleLabel(person.circle)}</span>
                    <span className="mt-1 block text-sm text-muted-foreground">{cards} cards · {places} addresses</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <PersonEditor key={adding ? "new-person" : "new-person-idle"} open={adding} person={null} onOpenChange={setAdding} />
    </div>
  );
}

function PersonScreen({ id }: { id: string }) {
  const { vault, go } = useFolio();
  const [editing, setEditing] = useState(false);
  const [addingDoc, setAddingDoc] = useState(false);
  const [addingAddress, setAddingAddress] = useState(false);
  const [addingSecret, setAddingSecret] = useState(false);
  if (!vault) return null;
  const person = vault.people.find((item) => item.id === id);
  if (!person) return <EmptyState title="That person is not here" body="They may have been removed from this wallet." />;
  const docs = vault.documents.filter((doc) => doc.personId === id);
  const addresses = vault.addresses.filter((address) => address.personId === id);
  const secrets = vault.secrets.filter((secret) => secret.personId === id);
  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar name={person.name} hue={person.hue} large />
          <div>
            <p className="text-sm text-[var(--brass)]">{personLine(person)}</p>
            <h1 className="font-heading text-4xl">{person.name}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{[person.phone, person.email].filter(Boolean).join(" · ") || "No phone or email yet"}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => go({ name: "emergency", personId: person.id })}>
            <HeartPulse /> Emergency
          </Button>
          <Button variant="outline" onClick={() => setEditing(true)}>Edit</Button>
        </div>
      </header>
      <section className="grid gap-3 sm:grid-cols-3">
        <Info label="Date of birth" value={person.dob ? formatDate(person.dob) : "Not set"} />
        <Info label="Blood group" value={person.bloodGroup || "Not set"} />
        <Info label="Allergies" value={person.allergies || "Not listed"} />
      </section>
      {person.notes ? <p className="text-sm leading-6 text-muted-foreground">{person.notes}</p> : null}
      <section className="grid gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-2xl">Cards</h2>
          <Button variant="outline" onClick={() => setAddingDoc(true)}><Plus /> Card</Button>
        </div>
        {docs.length === 0 ? <p className="text-sm text-muted-foreground">No cards for {person.name} yet.</p> : (
          <div className="grid gap-4 sm:grid-cols-2">{docs.map((doc) => <DocCard key={doc.id} doc={doc} />)}</div>
        )}
      </section>
      <section className="grid gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-2xl">Addresses</h2>
          <Button variant="outline" onClick={() => setAddingAddress(true)}><Plus /> Address</Button>
        </div>
        {addresses.length === 0 ? <p className="text-sm text-muted-foreground">No addresses yet.</p> : (
          <ul className="grid gap-3">{addresses.map((address) => <AddressCard key={address.id} id={address.id} />)}</ul>
        )}
      </section>
      <section className="grid gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-2xl">Logins</h2>
          <Button variant="outline" onClick={() => setAddingSecret(true)}><Plus /> Login</Button>
        </div>
        {secrets.length === 0 ? <p className="text-sm text-muted-foreground">No saved logins.</p> : (
          <ul className="grid gap-3">{secrets.map((secret) => <SecretCard key={secret.id} id={secret.id} />)}</ul>
        )}
      </section>
      <PersonEditor open={editing} person={person} onOpenChange={setEditing} />
      <DocumentEditor open={addingDoc} document={null} presetPersonId={person.id} onOpenChange={setAddingDoc} />
      <AddressEditor open={addingAddress} address={null} presetPersonId={person.id} onOpenChange={setAddingAddress} />
      <SecretEditor open={addingSecret} secret={null} presetPersonId={person.id} onOpenChange={setAddingSecret} />
    </div>
  );
}

function DocumentScreen({ id }: { id: string }) {
  const { vault, patch, go } = useFolio();
  const [editing, setEditing] = useState(false);
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    patch((current) => touchRecent(current, id));
  }, [id, patch]);
  if (!vault) return null;
  const doc = vault.documents.find((item) => item.id === id);
  if (!doc) return <EmptyState title="That card is not here" body="It may have been removed." />;
  const type = docType(doc.type);
  const address = vault.addresses.find((item) => item.id === doc.addressId);
  return (
    <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
      <DocCard doc={doc} />
      <section className="panel">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm text-[var(--brass)]">{type.label}</p>
            <h1 className="font-heading text-4xl">{doc.title || type.label}</h1>
            <button type="button" className="mt-1 text-sm text-muted-foreground underline" onClick={() => go({ name: "person", id: doc.personId })}>
              {personName(vault, doc.personId)}
            </button>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setRevealed((open) => !open)}>{revealed ? "Hide number" : "Reveal number"}</Button>
            <Button onClick={() => setEditing(true)}>Edit</Button>
          </div>
        </div>
        <div className="mt-2">
          <CopyRow
            label={type.numberLabel}
            value={doc.number ? (revealed ? prettyNumber(doc.type, doc.number) : doc.number) : ""}
            secret={!revealed}
          />
          <CopyRow label="Name on document" value={doc.nameOnDoc} />
          <CopyRow label="Issued" value={formatDate(doc.issuedOn)} />
          <CopyRow label="Expires" value={[formatDate(doc.expiresOn), expiryPhrase(doc.expiresOn)].filter(Boolean).join(" · ")} />
          <CopyRow label="Issuer" value={doc.issuer} />
          {type.fields.map((field) => (
            <CopyRow key={field.key} label={field.label} value={doc.fields[field.key] ?? ""} />
          ))}
          {address ? <CopyRow label="Address" value={formatAddress(address)} /> : null}
          {doc.notes ? <p className="pt-4 text-sm leading-6 text-muted-foreground">{doc.notes}</p> : null}
        </div>
        {isImageData(doc.scan) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={doc.scan} alt="" className="mt-4 max-h-80 w-full rounded-2xl object-contain" />
        ) : null}
        <p className="mt-4 text-xs leading-5 text-muted-foreground">This is your own note of a document. It is not an official identity card.</p>
      </section>
      <DocumentEditor open={editing} document={doc} onOpenChange={setEditing} />
    </div>
  );
}

function AddressesScreen() {
  const { vault } = useFolio();
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  if (!vault) return null;
  const editing = vault.addresses.find((address) => address.id === editingId) ?? null;
  return (
    <div className="grid gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-4xl">Addresses</h1>
          <p className="mt-1 text-sm text-muted-foreground">Home, work, and the permanent address that forms keep asking for.</p>
        </div>
        <Button onClick={() => setAdding(true)}><Plus /> Add an address</Button>
      </header>
      {vault.addresses.length === 0 ? <EmptyState title="No addresses yet" body="Save each place once, then copy it the next time a form asks." /> : (
        <ul className="grid gap-3">
          {vault.addresses.map((address) => (
            <li key={address.id}>
              <AddressCard id={address.id} onEdit={() => setEditingId(address.id)} />
            </li>
          ))}
        </ul>
      )}
      <AddressEditor open={adding} address={null} onOpenChange={setAdding} />
      <AddressEditor open={Boolean(editing)} address={editing} onOpenChange={(open) => { if (!open) setEditingId(null); }} />
    </div>
  );
}

function AddressCard({ id, onEdit }: { id: string; onEdit?: () => void }) {
  const { vault, go } = useFolio();
  if (!vault) return null;
  const address = vault.addresses.find((item) => item.id === id);
  if (!address) return null;
  return (
    <article className="panel">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-[var(--brass)]">{address.label}{address.primary ? " · Primary" : ""}</p>
          <button type="button" className="font-heading text-2xl" onClick={() => go({ name: "person", id: address.personId })}>{personName(vault, address.personId)}</button>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => void copyText(formatAddress(address))}>Copy</Button>
          {onEdit ? <Button variant="outline" onClick={onEdit}>Edit</Button> : null}
        </div>
      </div>
      <p className="mt-3 text-sm leading-6 whitespace-pre-line">{formatAddress(address)}</p>
    </article>
  );
}

function KeysScreen() {
  const { vault } = useFolio();
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  if (!vault) return null;
  const editing = vault.secrets.find((secret) => secret.id === editingId) ?? null;
  return (
    <div className="grid gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-4xl">Logins</h1>
          <p className="mt-1 max-w-xl text-sm leading-6 text-muted-foreground">Passwords for the portals that sit next to these documents. They are sealed with the same passphrase.</p>
        </div>
        <Button onClick={() => setAdding(true)}><Plus /> Add a login</Button>
      </header>
      {vault.secrets.length === 0 ? <EmptyState title="No logins saved" body="Add the income-tax portal, a bank login, or anything you want beside the matching document." /> : (
        <ul className="grid gap-3">{vault.secrets.map((secret) => <li key={secret.id}><SecretCard id={secret.id} onEdit={() => setEditingId(secret.id)} /></li>)}</ul>
      )}
      <SecretEditor open={adding} secret={null} onOpenChange={setAdding} />
      <SecretEditor open={Boolean(editing)} secret={editing} onOpenChange={(open) => { if (!open) setEditingId(null); }} />
    </div>
  );
}

function SecretCard({ id, onEdit }: { id: string; onEdit?: () => void }) {
  const { vault } = useFolio();
  const [shown, setShown] = useState(false);
  if (!vault) return null;
  const secret = vault.secrets.find((item) => item.id === id);
  if (!secret) return null;
  const href = safeHttpUrl(secret.url);
  return (
    <article className="panel">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-2xl">{secret.label}</h2>
          <p className="text-sm text-muted-foreground">{personName(vault, secret.personId)}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setShown((open) => !open)}>{shown ? "Hide" : "Reveal"}</Button>
          {onEdit ? <Button variant="outline" onClick={onEdit}>Edit</Button> : null}
        </div>
      </div>
      <CopyRow label="Username" value={secret.username} />
      <CopyRow label="Password" value={secret.password} secret={!shown} />
      {href ? (
        <a className="mt-3 inline-block text-sm text-[var(--brass)] underline" href={href} target="_blank" rel="noreferrer">
          {href}
        </a>
      ) : secret.url ? <p className="mt-3 text-sm text-muted-foreground">{secret.url}</p> : null}
      {secret.notes ? <p className="mt-3 text-sm leading-6 text-muted-foreground">{secret.notes}</p> : null}
    </article>
  );
}

function ShareScreen() {
  const { vault, mode, patch } = useFolio();
  const [peopleOn, setPeopleOn] = useState<string[]>([]);
  const [docsOn, setDocsOn] = useState<string[]>([]);
  const [addressOn, setAddressOn] = useState<string[]>([]);
  const [scans, setScans] = useState(false);
  const [logins, setLogins] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [hours, setHours] = useState("24");
  const [note, setNote] = useState("");
  const [title, setTitle] = useState("Papers from my wallet");
  const [code, setCode] = useState("");
  const [sealing, setSealing] = useState(false);
  const [incoming, setIncoming] = useState("");
  const [openPassword, setOpenPassword] = useState("");
  const [opened, setOpened] = useState<SharePayload | null>(null);
  const [opening, setOpening] = useState(false);
  if (!vault) return null;
  const wallet = vault;

  function togglePerson(id: string, on: boolean) {
    setPeopleOn((current) => (on ? [...new Set([...current, id])] : current.filter((item) => item !== id)));
    const docIds = wallet.documents.filter((doc) => doc.personId === id).map((doc) => doc.id);
    const addressIds = wallet.addresses.filter((address) => address.personId === id).map((address) => address.id);
    setDocsOn((current) => (on ? [...new Set([...current, ...docIds])] : current.filter((item) => !docIds.includes(item))));
    setAddressOn((current) => (on ? [...new Set([...current, ...addressIds])] : current.filter((item) => !addressIds.includes(item))));
  }

  async function seal(event: FormEvent) {
    event.preventDefault();
    const problem = passphraseIssue(password, confirm);
    if (problem) {
      toast.error(problem);
      return;
    }
    if (docsOn.length === 0 && addressOn.length === 0 && peopleOn.length === 0) {
      toast.error("Choose at least one person, card, or address.");
      return;
    }
    const documents = wallet.documents
      .filter((doc) => docsOn.includes(doc.id))
      .map((doc) => (scans ? doc : { ...doc, scan: "" }));
    const addresses = wallet.addresses.filter((address) => addressOn.includes(address.id));
    const personIds = new Set<string>([...peopleOn, ...documents.map((doc) => doc.personId), ...addresses.map((address) => address.personId)]);
    const people = wallet.people.filter((person) => personIds.has(person.id));
    const secrets = logins ? wallet.secrets.filter((secret) => secret.personId && personIds.has(secret.personId)) : [];
    setSealing(true);
    try {
      const sealed = await sealShare(password, {
        v: 1,
        kind: "folio-share",
        title: title.trim() || "Shared papers",
        note: note.trim(),
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + Number(hours) * 3_600_000).toISOString(),
        people,
        documents,
        addresses,
        secrets,
      });
      setCode(sealed);
      toast.success("Share sealed. Send the code one way and the passphrase another.");
    } catch {
      toast.error("The share could not be sealed.");
    } finally {
      setSealing(false);
    }
  }

  async function unseal(event: FormEvent) {
    event.preventDefault();
    setOpening(true);
    try {
      setOpened(await openShare(openPassword, incoming));
    } catch (error) {
      setOpened(null);
      toast.error(error instanceof Error ? error.message : "Could not open that share.");
    } finally {
      setOpening(false);
    }
  }

  return (
    <div className="grid gap-5">
      <header>
        <h1 className="font-heading text-4xl">Share</h1>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
          Seal a copy with its own passphrase and an expiry. The code does not unlock your wallet. Tell the passphrase in person or on a different channel from the code.
        </p>
      </header>
      <Tabs defaultValue="create">
        <TabsList>
          <TabsTrigger value="create">Create</TabsTrigger>
          <TabsTrigger value="open">Open</TabsTrigger>
        </TabsList>
        <TabsContent value="create" className="pt-4">
          <form className="grid gap-4" onSubmit={(event) => void seal(event)}>
            <Field label="What to call this share">
              <Input value={title} onChange={(event) => setTitle(event.target.value)} />
            </Field>
            <fieldset className="grid gap-2">
              <legend className="text-sm font-medium">Include</legend>
              {vault.people.length === 0 ? <p className="text-sm text-muted-foreground">Add people before sharing their papers.</p> : vault.people.map((person) => (
                <label key={person.id} className="flex items-center gap-2 text-sm">
                  <Checkbox checked={peopleOn.includes(person.id)} onCheckedChange={(checked) => togglePerson(person.id, checked)} />
                  {person.name}
                  <span className="text-muted-foreground">· {personLine(person)}</span>
                </label>
              ))}
            </fieldset>
            {docsOn.length > 0 ? (
              <fieldset className="grid gap-2">
                <legend className="text-sm font-medium">Cards in the share</legend>
                {vault.documents.filter((doc) => docsOn.includes(doc.id)).map((doc) => (
                  <label key={doc.id} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked
                      onCheckedChange={(checked) => {
                        if (!checked) setDocsOn((current) => current.filter((item) => item !== doc.id));
                      }}
                    />
                    {doc.title || docType(doc.type).label}
                    <span className="text-muted-foreground">· {personName(vault, doc.personId)}</span>
                  </label>
                ))}
              </fieldset>
            ) : null}
            <label className="flex items-start gap-2 text-sm">
              <Checkbox checked={scans} onCheckedChange={setScans} />
              <span>Include photo scans. The code gets much longer.</span>
            </label>
            <label className="flex items-start gap-2 text-sm">
              <Checkbox checked={logins} onCheckedChange={setLogins} />
              <span>Include logins for the selected people. Leave this off unless they truly need a password.</span>
            </label>
            <Field label="Note for the recipient">
              <Textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="For the hospital desk" />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Share passphrase">
                <Input type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
              </Field>
              <Field label="Repeat share passphrase">
                <Input type="password" autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} required />
              </Field>
            </div>
            <Field label="Expires">
              <Select value={hours} items={{ "1": "In 1 hour", "24": "In 24 hours", "168": "In 7 days", "720": "In 30 days" }} onValueChange={(value) => setHours(value ?? "24")}>
                <SelectTrigger className="w-full sm:w-64">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">In 1 hour</SelectItem>
                  <SelectItem value="24">In 24 hours</SelectItem>
                  <SelectItem value="168">In 7 days</SelectItem>
                  <SelectItem value="720">In 30 days</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Button type="submit" disabled={sealing}>{sealing ? "Sealing…" : "Seal a share"}</Button>
            {code ? (
              <div className="grid gap-2">
                <Textarea readOnly value={code} className="min-h-28 font-mono text-xs" />
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" onClick={() => void copyText(code)}>Copy code</Button>
                  <Button type="button" variant="outline" onClick={() => downloadText("folio-share.txt", code, "text/plain")}>Download</Button>
                </div>
                {code.length > 8000 ? <p className="text-xs text-muted-foreground">This code is long. Downloading it is easier than pasting it into a chat.</p> : null}
              </div>
            ) : null}
          </form>
        </TabsContent>
        <TabsContent value="open" className="grid gap-4 pt-4">
          <form className="grid gap-3" onSubmit={(event) => void unseal(event)}>
            <Field label="Share code">
              <Textarea value={incoming} onChange={(event) => setIncoming(event.target.value)} className="min-h-28 font-mono text-xs" placeholder="FOLIO1." />
            </Field>
            <Field label="Share file">
              <Input type="file" accept=".txt,text/plain" onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                if (file.size > 2_000_000) {
                  toast.error("That file is too large.");
                  return;
                }
                void file.text().then(setIncoming);
              }} />
            </Field>
            <Field label="Share passphrase">
              <Input type="password" value={openPassword} onChange={(event) => setOpenPassword(event.target.value)} required />
            </Field>
            <Button type="submit" disabled={opening}>{opening ? "Opening…" : "Open share"}</Button>
          </form>
          {opened ? <OpenedShare payload={opened} onSave={() => {
            if (mode === "sample") {
              patch((current) => absorbShare(current, opened));
              toast.message("Added inside the practice wallet. Create your own wallet to keep it.");
              return;
            }
            patch((current) => absorbShare(current, opened));
            toast.success("Saved into your wallet.");
          }} /> : null}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function OpenedShare({ payload, onSave }: { payload: SharePayload; onSave: () => void }) {
  const when = formatDate(payload.expiresAt.slice(0, 10));
  return (
    <section className="panel grid gap-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-3xl">{payload.title}</h2>
          <p className="text-sm text-muted-foreground">Expires {when}. This is a copy, not a live link.</p>
        </div>
        <Button onClick={onSave}>Save into my wallet</Button>
      </div>
      {payload.note ? <p className="text-sm leading-6">{payload.note}</p> : null}
      {payload.people.map((person) => (
        <article key={person.id} className="rounded-2xl bg-black/20 p-3">
          <h3 className="font-medium">{person.name}</h3>
          <p className="text-sm text-muted-foreground">{personLine(person)}{person.phone ? ` · ${person.phone}` : ""}</p>
          <ul className="mt-2 text-sm">
            {payload.documents.filter((doc) => doc.personId === person.id).map((doc) => (
              <li key={doc.id}>{docType(doc.type).label}: {prettyNumber(doc.type, doc.number) || "no number"}</li>
            ))}
            {payload.addresses.filter((address) => address.personId === person.id).map((address) => (
              <li key={address.id} className="whitespace-pre-line">{address.label}: {formatAddress(address)}</li>
            ))}
          </ul>
        </article>
      ))}
      {payload.secrets.length > 0 ? <p className="text-sm text-muted-foreground">This share includes {payload.secrets.length} login{payload.secrets.length === 1 ? "" : "s"}. Saving it stores those passwords in your wallet.</p> : null}
    </section>
  );
}

function SettingsScreen() {
  const folio = useFolio();
  const { vault, hint, viewerName, viewerEmail, mode, busy, patch, updateHint, changePassphrase, exportBackup, erase, lock } = folio;
  const [hintDraft, setHintDraft] = useState(hint);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [eraseText, setEraseText] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  if (!vault) return null;
  return (
    <div className="grid max-w-2xl gap-6">
      <header>
        <h1 className="font-heading text-4xl">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">Signed in as {viewerName || "you"}{viewerEmail ? ` · ${viewerEmail}` : ""}.</p>
      </header>
      <section className="panel grid gap-3">
        <h2 className="font-heading text-2xl">Auto-lock</h2>
        <Select
          value={String(vault.settings.autoLockMinutes)}
          items={Object.fromEntries(LOCK_MINUTES.map((minutes) => [String(minutes), `${minutes} minutes`]))}
          onValueChange={(value) => {
            const minutes = Number(value);
            if (LOCK_MINUTES.includes(minutes as (typeof LOCK_MINUTES)[number])) patch((currentVault) => setAutoLock(currentVault, minutes));
          }}
        >
          <SelectTrigger className="w-full sm:w-56"><SelectValue /></SelectTrigger>
          <SelectContent>
            {LOCK_MINUTES.map((minutes) => <SelectItem key={minutes} value={String(minutes)}>{minutes} minutes of stillness</SelectItem>)}
          </SelectContent>
        </Select>
        {mode === "ready" ? <Button variant="outline" onClick={() => void lock()}>Lock now</Button> : null}
      </section>
      <section className="panel grid gap-3">
        <h2 className="font-heading text-2xl">Hint</h2>
        <Field label="Vague reminder" hint="Stored outside the seal. Do not write the passphrase.">
          <Input value={hintDraft} maxLength={160} onChange={(event) => setHintDraft(event.target.value)} />
        </Field>
        <Button variant="outline" onClick={() => updateHint(hintDraft)} disabled={mode !== "ready"}>Save hint</Button>
      </section>
      <section className="panel grid gap-3">
        <h2 className="font-heading text-2xl">Change passphrase</h2>
        <Field label="Current passphrase"><Input type="password" value={current} onChange={(event) => setCurrent(event.target.value)} autoComplete="current-password" /></Field>
        <Field label="New passphrase"><Input type="password" value={next} onChange={(event) => setNext(event.target.value)} autoComplete="new-password" /></Field>
        <Field label="Repeat new passphrase"><Input type="password" value={confirm} onChange={(event) => setConfirm(event.target.value)} autoComplete="new-password" /></Field>
        <Button
          disabled={busy || mode !== "ready"}
          onClick={() => {
            const problem = passphraseIssue(next, confirm);
            if (problem) {
              toast.error(problem);
              return;
            }
            void changePassphrase(current, next, hintDraft).then((ok) => {
              if (ok) {
                setCurrent("");
                setNext("");
                setConfirm("");
              }
            });
          }}
        >
          Update passphrase
        </Button>
      </section>
      <section className="panel grid gap-3">
        <h2 className="font-heading text-2xl">Backup</h2>
        <p className="text-sm leading-6 text-muted-foreground">The file is sealed with your passphrase. Without the passphrase it is only noise. Keep a copy somewhere you can reach if this account is empty.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => void exportBackup()} disabled={mode !== "ready"}>Download backup</Button>
          <Button variant="outline" onClick={() => setImportOpen(true)}>Restore a backup</Button>
        </div>
      </section>
      <section className="panel grid gap-3">
        <h2 className="font-heading text-2xl">How the seal works</h2>
        <p className="text-sm leading-6 text-muted-foreground">
          Your passphrase never leaves this browser. Folio turns it into a key, seals the wallet with AES-GCM, and saves only the sealed text. A forgotten passphrase cannot be recovered. Folio is a personal organizer. It is not affiliated with UIDAI, the Income Tax Department, or any government portal, and it does not verify what you type.
        </p>
      </section>
      {mode === "ready" ? (
        <section className="panel grid gap-3">
          <h2 className="flex items-center gap-2 font-heading text-2xl text-destructive"><AlertTriangle /> Erase wallet</h2>
          <p className="text-sm leading-6 text-muted-foreground">This deletes the sealed wallet on this account. Download a backup first if you might want it back. Type ERASE to confirm.</p>
          <Input value={eraseText} onChange={(event) => setEraseText(event.target.value)} placeholder="ERASE" />
          <Button variant="destructive" disabled={busy || eraseText !== "ERASE"} onClick={() => void erase()}>Erase this wallet</Button>
        </section>
      ) : null}
      <ImportDialog open={importOpen} onOpenChange={setImportOpen} />
    </div>
  );
}

function EmergencyScreen({ personId }: { personId: string }) {
  const { vault } = useFolio();
  if (!vault) return null;
  const person = vault.people.find((item) => item.id === personId) ?? vault.people.find((item) => item.circle === "self") ?? vault.people[0];
  if (!person) return <EmptyState title="No emergency card yet" body="Add a person and their blood group, allergies, or an emergency contact." />;
  return (
    <section className="emergency-card">
      <p className="text-sm tracking-[0.18em] uppercase">Emergency card</p>
      <h1 className="mt-2 font-heading text-5xl">{person.name}</h1>
      <p className="mt-6 text-sm tracking-[0.16em] uppercase">Blood group</p>
      <p className="font-heading text-7xl leading-none">{person.bloodGroup || "—"}</p>
      <p className="mt-6 text-sm tracking-[0.16em] uppercase">Allergies</p>
      <p className="text-2xl">{person.allergies || "Not listed"}</p>
      <p className="mt-6 text-sm tracking-[0.16em] uppercase">Contact</p>
      <p className="text-2xl">{person.emergencyContact || person.phone || "Not listed"}</p>
      <p className="mt-8 text-sm opacity-70">Show this to a doctor. It is a note you wrote, not a medical record.</p>
    </section>
  );
}

export function LockScreen() {
  const { hint, busy, unlock } = useFolio();
  const [password, setPassword] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  return (
    <main className="leather-app grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-md rounded-[2rem] border border-white/10 bg-black/30 p-6 shadow-2xl backdrop-blur-sm sm:p-8">
        <WalletMark />
        <h1 className="mt-6 font-heading text-5xl">Folio</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">Your papers, family records, and logins. The passphrase never leaves this device, and Folio cannot reset it.</p>
        <form
          className="mt-6 grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void unlock(password);
          }}
        >
          <Field label="Passphrase" hint={hint ? `Hint: ${hint}` : "There is no hint on this wallet."}>
            <Input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} autoFocus required />
          </Field>
          <Button type="submit" disabled={busy} className="h-11">{busy ? "Opening…" : "Unlock"}</Button>
        </form>
        <Button variant="ghost" className="mt-3" onClick={() => setImportOpen(true)}>Restore a backup</Button>
      </div>
      <ImportDialog open={importOpen} onOpenChange={setImportOpen} />
    </main>
  );
}

export function WalletMark() {
  return (
    <svg viewBox="0 0 64 48" className="h-12 w-16" aria-hidden="true">
      <rect x="2" y="8" width="60" height="36" rx="8" fill="#e4c48a" />
      <rect x="2" y="18" width="60" height="10" fill="#1a140c" />
      <circle cx="48" cy="32" r="3" fill="#1a140c" />
    </svg>
  );
}

function Avatar({ name, hue, large = false }: { name: string; hue: number; large?: boolean }) {
  return (
    <span
      className={large ? "grid size-16 place-items-center rounded-full text-lg font-semibold text-white" : "grid size-11 shrink-0 place-items-center rounded-full text-sm font-semibold text-white"}
      style={{ background: `linear-gradient(145deg, hsl(${hue} 42% 38%), hsl(${(hue + 28) % 360} 30% 18%))` }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-black/20 px-4 py-3">
      <p className="text-[0.7rem] tracking-[0.14em] text-muted-foreground uppercase">{label}</p>
      <p className="mt-1 font-medium">{value}</p>
    </div>
  );
}

function daysTone(iso: string): "bad" | "soon" {
  const phrase = expiryPhrase(iso) ?? "";
  return phrase.startsWith("Expired") || phrase === "Expires today" ? "bad" : "soon";
}

export function useSearchHits() {
  const { vault, query } = useFolio();
  return useMemo(() => (vault ? searchVault(vault, query) : []), [vault, query]);
}
