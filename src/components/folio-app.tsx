"use client";

import { FolioProvider } from "./folio/provider";
import { FolioFrame } from "./folio/shell";

export function FolioApp({
  hasVault,
  hint,
  viewerName,
  viewerEmail,
  preview,
}: {
  hasVault: boolean;
  hint: string;
  viewerName: string;
  viewerEmail: string;
  preview: boolean;
}) {
  return (
    <FolioProvider
      hasVault={hasVault}
      hint={hint}
      viewerName={viewerName}
      viewerEmail={viewerEmail}
      preview={preview}
    >
      <FolioFrame />
    </FolioProvider>
  );
}
