"use client";

import { useState, type ReactNode } from "react";
import { Copy, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { maskValue } from "@/lib/vault";

export async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success("Copied");
  } catch {
    toast.error("Could not copy from this browser.");
  }
}

export function downloadText(filename: string, contents: string, type = "application/json") {
  const blob = new Blob([contents], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string | null;
  children: ReactNode;
}) {
  return (
    <label className="grid gap-1.5 text-sm">
      <span className="font-medium">{label}</span>
      {children}
      {hint ? <span className="text-xs leading-5 text-muted-foreground">{hint}</span> : null}
    </label>
  );
}

export function CopyRow({
  label,
  value,
  secret = false,
}: {
  label: string;
  value: string;
  secret?: boolean;
}) {
  const [shown, setShown] = useState(false);
  if (!value.trim()) return null;
  return (
    <div className="flex items-start justify-between gap-3 border-b border-border/70 py-3">
      <div className="min-w-0">
        <p className="text-[0.7rem] tracking-[0.14em] text-muted-foreground uppercase">{label}</p>
        <p className="mt-1 font-medium break-all">{secret && !shown ? maskValue(value) : value}</p>
      </div>
      <div className="flex shrink-0">
        {secret ? (
          <Button type="button" variant="ghost" size="icon" aria-label={shown ? `Hide ${label}` : `Show ${label}`} onClick={() => setShown((open) => !open)}>
            {shown ? <EyeOff /> : <Eye />}
          </Button>
        ) : null}
        <Button type="button" variant="ghost" size="icon" aria-label={`Copy ${label}`} onClick={() => void copyText(value)}>
          <Copy />
        </Button>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  onConfirm,
  onOpenChange,
}: {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{body}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={() => {
              onConfirm();
              onOpenChange(false);
            }}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-3xl border border-dashed border-white/15 px-5 py-10 text-center">
      <h2 className="font-heading text-2xl">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">{body}</p>
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function passphraseIssue(password: string, confirm: string): string | null {
  if (password.length < 8) return "Use at least 8 characters. A short sentence is easier to remember and harder to guess.";
  if (password !== confirm) return "Those two passphrases do not match.";
  return null;
}
