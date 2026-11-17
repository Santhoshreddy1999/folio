"use client";

import { useState } from "react";
import {
  House,
  KeyRound,
  Lock,
  MapPin,
  Search,
  Settings,
  Share2,
  Users,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { CreateWalletDialog } from "./editors";
import type { View } from "./provider";
import { useFolio } from "./provider";
import { LockScreen, ScreenRouter, WalletMark, useSearchHits } from "./screens";

const NAV: { name: View["name"]; label: string; icon: typeof House }[] = [
  { name: "home", label: "Home", icon: House },
  { name: "wallet", label: "Cards", icon: Wallet },
  { name: "people", label: "People", icon: Users },
  { name: "addresses", label: "Addresses", icon: MapPin },
  { name: "keys", label: "Logins", icon: KeyRound },
  { name: "share", label: "Share", icon: Share2 },
];

export function FolioFrame() {
  const { mode } = useFolio();
  if (mode === "locked") return <LockScreen />;
  return <Shell />;
}

function Shell() {
  const folio = useFolio();
  const hits = useSearchHits();
  const [createOpen, setCreateOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const active = sectionOf(folio.view);

  return (
    <div className="leather-app min-h-dvh">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-white/10 bg-black/25 px-4 py-6 md:flex">
        <div className="flex items-center gap-3 px-2">
          <WalletMark />
          <div>
            <p className="font-heading text-2xl leading-none">Folio</p>
            <p className="text-xs text-muted-foreground">Personal wallet</p>
          </div>
        </div>
        <nav className="mt-8 grid gap-1" aria-label="Wallet">
          {NAV.map((item) => (
            <NavButton key={item.name} item={item} active={active === item.name} onClick={() => folio.go({ name: item.name } as View)} />
          ))}
        </nav>
        <div className="mt-auto grid gap-1">
          <Button variant="ghost" className="justify-start" data-active={active === "settings"} onClick={() => folio.go({ name: "settings" })}>
            <Settings /> Settings
          </Button>
          {folio.mode === "ready" ? (
            <Button variant="ghost" className="justify-start" onClick={() => void folio.lock()}>
              <Lock /> Lock
            </Button>
          ) : null}
        </div>
      </aside>
      <div className="md:pl-60">
        <header className="sticky top-0 z-20 border-b border-white/10 bg-[color-mix(in_oklch,var(--background)_86%,transparent)] px-4 py-3 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl items-center gap-3">
            {folio.canBack ? (
              <Button variant="outline" onClick={folio.back}>Back</Button>
            ) : (
              <p className="font-heading text-xl md:hidden">Folio</p>
            )}
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={folio.query}
                onChange={(event) => folio.setQuery(event.target.value)}
                placeholder="Search names, numbers, cities"
                aria-label="Search the wallet"
                className="pl-9"
              />
              {hits.length > 0 ? (
                <ul className="absolute top-12 z-30 max-h-80 w-full overflow-auto rounded-2xl border border-white/10 bg-[var(--background)] p-1 shadow-2xl">
                  {hits.map((hit) => (
                    <li key={`${hit.kind}-${hit.id}`}>
                      <button
                        type="button"
                        className="w-full rounded-xl px-3 py-2 text-left hover:bg-white/8"
                        onClick={() => openHit(hit, folio.go)}
                      >
                        <span className="block text-sm font-medium">{hit.title}</span>
                        <span className="text-xs text-muted-foreground">{hit.kind} · {hit.detail}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            <p className="hidden text-xs text-muted-foreground sm:block">{saveLabel(folio.saveState)}</p>
          </div>
        </header>
        <main className="mx-auto grid max-w-6xl gap-4 px-4 py-5 pb-28 md:pb-10">
          {folio.preview ? (
            <p className="rounded-2xl border border-[var(--brass)]/40 bg-[var(--brass)]/10 px-4 py-3 text-sm">Preview copy. This wallet is separate from the live one.</p>
          ) : null}
          {folio.mode === "sample" ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--brass)]/40 bg-[var(--brass)]/10 px-4 py-3">
              <p className="max-w-2xl text-sm leading-6">Practice household with made-up numbers. Nothing here is saved. Create a wallet to keep your own papers.</p>
              <Button onClick={() => setCreateOpen(true)}>Create my wallet</Button>
            </div>
          ) : null}
          {folio.saveState === "conflict" ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive/40 px-4 py-3 text-sm">
              <p>This wallet was updated somewhere else. Reload before editing, or your latest change may be dropped.</p>
              <Button variant="outline" onClick={() => void folio.reload()}>Reload</Button>
            </div>
          ) : null}
          {folio.saveState === "error" ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive/40 px-4 py-3 text-sm">
              <p>The last change was not sealed. Your passphrase is still required to try again.</p>
              <Button variant="outline" onClick={folio.retrySave}>Try again</Button>
            </div>
          ) : null}
          <ScreenRouter />
        </main>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-white/10 bg-[color-mix(in_oklch,var(--background)_92%,black)] px-1 py-2 md:hidden" aria-label="Wallet">
        {NAV.filter((item) => ["home", "wallet", "people", "share"].includes(item.name)).map((item) => (
          <button key={item.name} type="button" className="grid justify-items-center gap-1 text-[0.7rem]" data-active={active === item.name} onClick={() => folio.go({ name: item.name } as View)}>
            <item.icon className="size-5" />
            {item.label}
          </button>
        ))}
        <button type="button" className="grid justify-items-center gap-1 text-[0.7rem]" onClick={() => setMoreOpen(true)}>
          <Settings className="size-5" />
          More
        </button>
      </nav>
      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="rounded-t-3xl">
          <SheetHeader>
            <SheetTitle>More</SheetTitle>
          </SheetHeader>
          <div className="grid gap-2 px-4 pb-6">
            <Button variant="outline" onClick={() => { setMoreOpen(false); folio.go({ name: "addresses" }); }}>Addresses</Button>
            <Button variant="outline" onClick={() => { setMoreOpen(false); folio.go({ name: "keys" }); }}>Logins</Button>
            <Button variant="outline" onClick={() => { setMoreOpen(false); folio.go({ name: "settings" }); }}>Settings</Button>
            {folio.mode === "ready" ? <Button variant="outline" onClick={() => { setMoreOpen(false); void folio.lock(); }}>Lock wallet</Button> : null}
          </div>
        </SheetContent>
      </Sheet>
      <CreateWalletDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}

function NavButton({
  item,
  active,
  onClick,
}: {
  item: (typeof NAV)[number];
  active: boolean;
  onClick: () => void;
}) {
  const Icon = item.icon;
  return (
    <Button variant="ghost" className="justify-start" data-active={active} aria-current={active ? "page" : undefined} onClick={onClick}>
      <Icon /> {item.label}
    </Button>
  );
}

function sectionOf(view: View): string {
  if (view.name === "person" || view.name === "emergency") return "people";
  if (view.name === "document") return "wallet";
  return view.name;
}

function openHit(hit: { kind: string; id: string }, go: (view: View) => void) {
  if (hit.kind === "person") go({ name: "person", id: hit.id });
  else if (hit.kind === "document") go({ name: "document", id: hit.id });
  else if (hit.kind === "address") go({ name: "addresses" });
  else go({ name: "keys" });
}

function saveLabel(state: string): string {
  if (state === "saving") return "Sealing…";
  if (state === "saved") return "Sealed";
  if (state === "error") return "Not saved";
  if (state === "conflict") return "Needs reload";
  return "Practice";
}
