"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { base64ToBytes, bytesToBase64 } from "@/lib/bytes";
import { decryptJson, deriveKey, encryptJson, randomSalt } from "@/lib/crypto";
import { sampleVault } from "@/lib/sample";
import type { VaultData } from "@/lib/types";
import { blankVault, parseVault } from "@/lib/vault";
import { downloadText } from "./bits";

export type Mode = "sample" | "locked" | "ready";
export type SaveState = "local" | "saving" | "saved" | "error" | "conflict";

export type View =
  | { name: "home" }
  | { name: "wallet" }
  | { name: "people" }
  | { name: "person"; id: string }
  | { name: "document"; id: string }
  | { name: "addresses" }
  | { name: "keys" }
  | { name: "share" }
  | { name: "settings" }
  | { name: "emergency"; personId: string };

type Meta = { salt: string; hint: string; ciphertext: string; version: number };

const CLIENT_HEADERS = { "content-type": "application/json", "x-folio-client": "1" };

async function fetchMeta(): Promise<Meta | null> {
  const response = await fetch("/api/vault", { cache: "no-store" });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Could not reach the wallet.");
  return (await response.json()) as Meta;
}

type FolioContextValue = {
  mode: Mode;
  preview: boolean;
  viewerName: string;
  viewerEmail: string;
  hint: string;
  vault: VaultData | null;
  view: View;
  saveState: SaveState;
  busy: boolean;
  query: string;
  ownsVault: boolean;
  setQuery: (query: string) => void;
  go: (view: View) => void;
  back: () => void;
  canBack: boolean;
  patch: (recipe: (vault: VaultData) => VaultData) => void;
  createWallet: (password: string, hint: string) => Promise<boolean>;
  unlock: (password: string) => Promise<boolean>;
  lock: () => Promise<void>;
  updateHint: (hint: string) => void;
  changePassphrase: (current: string, next: string, hint: string) => Promise<boolean>;
  exportBackup: () => Promise<void>;
  importBackup: (file: File, password: string) => Promise<boolean>;
  erase: () => Promise<boolean>;
  reload: () => Promise<void>;
  retrySave: () => void;
};

const FolioContext = createContext<FolioContextValue | null>(null);

export function useFolio(): FolioContextValue {
  const value = useContext(FolioContext);
  if (!value) throw new Error("Folio is not ready.");
  return value;
}

export function FolioProvider({
  hasVault,
  hint,
  viewerName,
  viewerEmail,
  preview,
  children,
}: {
  hasVault: boolean;
  hint: string;
  viewerName: string;
  viewerEmail: string;
  preview: boolean;
  children: ReactNode;
}) {
  const [mode, setMode] = useState<Mode>(hasVault ? "locked" : "sample");
  const [vault, setVault] = useState<VaultData | null>(hasVault ? null : sampleVault());
  const [stack, setStack] = useState<View[]>([{ name: "home" }]);
  const [hintState, setHintState] = useState(hint);
  const [saveState, setSaveState] = useState<SaveState>(hasVault ? "saved" : "local");
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [ownsVault, setOwnsVault] = useState(hasVault);

  const keyRef = useRef<CryptoKey | null>(null);
  const saltRef = useRef<Uint8Array | null>(null);
  const versionRef = useRef(0);
  const hintRef = useRef(hint);
  const vaultRef = useRef<VaultData | null>(vault);
  const modeRef = useRef(mode);
  const timer = useRef<number | null>(null);
  const chain = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  const enqueue = useCallback(() => {
    chain.current = chain.current
      .then(async () => {
        if (modeRef.current !== "ready") return;
        const next = vaultRef.current;
        const key = keyRef.current;
        const salt = saltRef.current;
        if (!next || !key || !salt) return;
        setSaveState("saving");
        const ciphertext = await encryptJson(key, next);
        const response = await fetch("/api/vault", {
          method: "PUT",
          headers: CLIENT_HEADERS,
          body: JSON.stringify({
            salt: bytesToBase64(salt),
            hint: hintRef.current,
            ciphertext,
            expectedVersion: versionRef.current,
          }),
        });
        if (response.status === 409) {
          setSaveState("conflict");
          return;
        }
        if (!response.ok) throw new Error("save");
        const body = (await response.json()) as { version: number };
        versionRef.current = body.version;
        setSaveState("saved");
      })
      .catch(() => setSaveState("error"));
  }, []);

  const scheduleSave = useCallback(() => {
    if (modeRef.current !== "ready") return;
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      enqueue();
    }, 450);
  }, [enqueue]);

  const flush = useCallback(async () => {
    if (timer.current) {
      window.clearTimeout(timer.current);
      timer.current = null;
      enqueue();
    }
    await chain.current;
  }, [enqueue]);

  const patch = useCallback(
    (recipe: (current: VaultData) => VaultData) => {
      const current = vaultRef.current;
      if (!current) return;
      const next = recipe(current);
      if (next === current) return;
      if (JSON.stringify(next).length > 1_200_000) {
        toast.error("That is too large for the wallet. Remove a scan and try again.");
        return;
      }
      vaultRef.current = next;
      setVault(next);
      if (modeRef.current === "ready") scheduleSave();
    },
    [scheduleSave],
  );

  const go = useCallback((view: View) => {
    setQuery("");
    setStack((current) => {
      if (view.name === "person" || view.name === "document" || view.name === "emergency") {
        return [...current, view];
      }
      return [view];
    });
  }, []);

  const back = useCallback(() => {
    setStack((current) => (current.length > 1 ? current.slice(0, -1) : [{ name: "home" }]));
  }, []);

  const lock = useCallback(async () => {
    await flush();
    keyRef.current = null;
    saltRef.current = null;
    vaultRef.current = null;
    setVault(null);
    setStack([{ name: "home" }]);
    setQuery("");
    setMode("locked");
    setSaveState("saved");
  }, [flush]);

  const minutes = mode === "ready" ? (vault?.settings.autoLockMinutes ?? 0) : 0;

  useEffect(() => {
    if (!minutes) return;
    let idle = 0;
    const arm = () => {
      window.clearTimeout(idle);
      idle = window.setTimeout(() => {
        void lock();
      }, minutes * 60_000);
    };
    arm();
    window.addEventListener("pointerdown", arm);
    window.addEventListener("keydown", arm);
    return () => {
      window.clearTimeout(idle);
      window.removeEventListener("pointerdown", arm);
      window.removeEventListener("keydown", arm);
    };
  }, [minutes, lock]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") void flush();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [flush]);

  const adopt = useCallback((opened: VaultData, salt: Uint8Array, key: CryptoKey, version: number, nextHint: string) => {
    keyRef.current = key;
    saltRef.current = salt;
    versionRef.current = version;
    hintRef.current = nextHint;
    vaultRef.current = opened;
    setHintState(nextHint);
    setVault(opened);
    setOwnsVault(true);
    setMode("ready");
    setSaveState("saved");
    setStack([{ name: "home" }]);
    setQuery("");
  }, []);

  const createWallet = useCallback(async (password: string, nextHint: string) => {
    setBusy(true);
    try {
      const salt = randomSalt();
      const key = await deriveKey(password, salt);
      const fresh = blankVault();
      const ciphertext = await encryptJson(key, fresh);
      const sealedHint = nextHint.trim().slice(0, 160);
      const response = await fetch("/api/vault", {
        method: "PUT",
        headers: CLIENT_HEADERS,
        body: JSON.stringify({ salt: bytesToBase64(salt), hint: sealedHint, ciphertext, expectedVersion: 0 }),
      });
      if (response.status === 409) {
        toast.error("A wallet already exists. Reload the page to unlock it.");
        return false;
      }
      if (!response.ok) throw new Error("create");
      const body = (await response.json()) as { version: number };
      adopt(fresh, salt, key, body.version, sealedHint);
      toast.success("Your wallet is sealed. Only this passphrase opens it.");
      return true;
    } catch {
      toast.error("The wallet could not be created.");
      return false;
    } finally {
      setBusy(false);
    }
  }, [adopt]);

  const unlock = useCallback(async (password: string) => {
    setBusy(true);
    try {
      const meta = await fetchMeta();
      if (!meta) {
        toast.error("No wallet was found. Reload the page and create one.");
        return false;
      }
      const salt = base64ToBytes(meta.salt);
      const key = await deriveKey(password, salt);
      const opened = parseVault(await decryptJson(key, meta.ciphertext));
      adopt(opened, salt, key, meta.version, meta.hint ?? "");
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not open the wallet.");
      return false;
    } finally {
      setBusy(false);
    }
  }, [adopt]);

  const updateHint = useCallback(
    (nextHint: string) => {
      const sealed = nextHint.trim().slice(0, 160);
      hintRef.current = sealed;
      setHintState(sealed);
      scheduleSave();
      toast.success(modeRef.current === "ready" ? "Hint saved with the next seal." : "Hint noted in this practice wallet.");
    },
    [scheduleSave],
  );

  const changePassphrase = useCallback(async (current: string, next: string, nextHint: string) => {
    setBusy(true);
    try {
      await flush();
      const meta = await fetchMeta();
      const data = vaultRef.current;
      if (!meta || !data) throw new Error("Open the wallet first.");
      await decryptJson(await deriveKey(current, base64ToBytes(meta.salt)), meta.ciphertext);
      const salt = randomSalt();
      const key = await deriveKey(next, salt);
      const ciphertext = await encryptJson(key, data);
      const sealedHint = nextHint.trim().slice(0, 160);
      const response = await fetch("/api/vault", {
        method: "PUT",
        headers: CLIENT_HEADERS,
        body: JSON.stringify({
          salt: bytesToBase64(salt),
          hint: sealedHint,
          ciphertext,
          expectedVersion: meta.version,
        }),
      });
      if (response.status === 409) {
        toast.error("This wallet changed somewhere else. Reload it, then try again.");
        return false;
      }
      if (!response.ok) throw new Error("save");
      const body = (await response.json()) as { version: number };
      keyRef.current = key;
      saltRef.current = salt;
      versionRef.current = body.version;
      hintRef.current = sealedHint;
      setHintState(sealedHint);
      setSaveState("saved");
      toast.success("Passphrase updated. The old one no longer opens this wallet.");
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The passphrase was not changed.");
      return false;
    } finally {
      setBusy(false);
    }
  }, [flush]);

  const exportBackup = useCallback(async () => {
    const key = keyRef.current;
    const salt = saltRef.current;
    const data = vaultRef.current;
    if (!key || !salt || !data || modeRef.current !== "ready") {
      toast.error("Unlock your wallet before exporting a backup.");
      return;
    }
    await flush();
    const ciphertext = await encryptJson(key, vaultRef.current ?? data);
    downloadText(
      "folio-backup.json",
      JSON.stringify({
        folio: "backup",
        v: 1,
        salt: bytesToBase64(salt),
        hint: hintRef.current,
        ciphertext,
      }),
    );
    toast.success("Backup downloaded. Keep it with the passphrase, not inside the file name.");
  }, [flush]);

  const importBackup = useCallback(async (file: File, password: string) => {
    setBusy(true);
    try {
      if (file.size > 2_500_000) throw new Error("That backup is too large.");
      const parsed = JSON.parse(await file.text()) as {
        folio?: string;
        salt?: string;
        hint?: string;
        ciphertext?: string;
      };
      if (parsed.folio !== "backup" || typeof parsed.salt !== "string" || typeof parsed.ciphertext !== "string") {
        throw new Error("That is not a Folio backup.");
      }
      const salt = base64ToBytes(parsed.salt);
      const key = await deriveKey(password, salt);
      const opened = parseVault(await decryptJson(key, parsed.ciphertext));
      const meta = await fetchMeta();
      const sealedHint = typeof parsed.hint === "string" ? parsed.hint.slice(0, 160) : "";
      const response = await fetch("/api/vault", {
        method: "PUT",
        headers: CLIENT_HEADERS,
        body: JSON.stringify({
          salt: parsed.salt,
          hint: sealedHint,
          ciphertext: parsed.ciphertext,
          expectedVersion: meta?.version ?? 0,
        }),
      });
      if (response.status === 409) {
        toast.error("This wallet changed somewhere else. Reload it, then import again.");
        return false;
      }
      if (!response.ok) throw new Error("The backup could not be saved.");
      const body = (await response.json()) as { version: number };
      adopt(opened, salt, key, body.version, sealedHint);
      toast.success("Backup restored.");
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The backup could not be opened.");
      return false;
    } finally {
      setBusy(false);
    }
  }, [adopt]);

  const erase = useCallback(async () => {
    setBusy(true);
    try {
      const response = await fetch("/api/vault", {
        method: "DELETE",
        headers: CLIENT_HEADERS,
        body: JSON.stringify({ confirm: "ERASE" }),
      });
      if (!response.ok && response.status !== 204) throw new Error("erase");
      keyRef.current = null;
      saltRef.current = null;
      const practice = sampleVault();
      vaultRef.current = practice;
      hintRef.current = "";
      versionRef.current = 0;
      setVault(practice);
      setHintState("");
      setOwnsVault(false);
      setMode("sample");
      setSaveState("local");
      setStack([{ name: "home" }]);
      toast.success("The wallet on this account was erased.");
      return true;
    } catch {
      toast.error("The wallet could not be erased.");
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const reload = useCallback(async () => {
    const key = keyRef.current;
    if (!key) return;
    try {
      const meta = await fetchMeta();
      if (!meta) return;
      const opened = parseVault(await decryptJson(key, meta.ciphertext));
      saltRef.current = base64ToBytes(meta.salt);
      versionRef.current = meta.version;
      hintRef.current = meta.hint ?? "";
      vaultRef.current = opened;
      setHintState(meta.hint ?? "");
      setVault(opened);
      setSaveState("saved");
      toast.success("Reloaded the latest sealed copy.");
    } catch {
      toast.error("This wallet was resealed. Unlock it again.");
      await lock();
    }
  }, [lock]);

  const retrySave = useCallback(() => {
    enqueue();
  }, [enqueue]);

  const view = stack[stack.length - 1] ?? { name: "home" };

  return (
    <FolioContext.Provider
      value={{
        mode,
        preview,
        viewerName,
        viewerEmail,
        hint: hintState,
        vault,
        view,
        saveState,
        busy,
        query,
        ownsVault,
        setQuery,
        go,
        back,
        canBack: stack.length > 1,
        patch,
        createWallet,
        unlock,
        lock,
        updateHint,
        changePassphrase,
        exportBackup,
        importBackup,
        erase,
        reload,
        retrySave,
      }}
    >
      {children}
    </FolioContext.Provider>
  );
}
