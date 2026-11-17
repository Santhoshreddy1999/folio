import { headers } from "next/headers";
import { getIdentity } from "../../cursor/identity.js";
import { FolioApp } from "@/components/folio-app";
import { readVault } from "@/lib/vault-store";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const identity = await getIdentity(await headers());
  if (!identity.verified) {
    return (
      <Gate
        title="Folio stays with its owner"
        body="Sign in to open this wallet. The papers inside are not public."
      />
    );
  }
  if (identity.kind !== "person") {
    return (
      <Gate
        title="Folio is for a person"
        body="Open it while you are signed in. An API key does not have a wallet."
      />
    );
  }
  const stage = identity.stage === "preview" ? "preview" : "production";
  let row: Awaited<ReturnType<typeof readVault>> = null;
  try {
    row = await readVault(identity.sub, stage);
  } catch {
    return (
      <Gate
        title="The wallet could not be reached"
        body="The saved copy did not answer. Try again in a moment. Your passphrase was not involved."
      />
    );
  }
  return (
    <FolioApp
      hasVault={row !== null}
      hint={row?.hint ?? ""}
      viewerName={identity.name}
      viewerEmail={identity.email}
      preview={stage === "preview"}
    />
  );
}

function Gate({ title, body }: { title: string; body: string }) {
  return (
    <main className="leather-app grid min-h-dvh place-items-center px-6">
      <div className="max-w-md text-center">
        <p className="font-heading text-5xl">Folio</p>
        <h1 className="mt-4 font-heading text-3xl">{title}</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">{body}</p>
      </div>
    </main>
  );
}
