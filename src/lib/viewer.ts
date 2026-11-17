import { requireIdentity } from "../../cursor/identity.js";
import { json } from "./http";

export type Viewer = {
  sub: string;
  name: string;
  email: string;
  stage: "production" | "preview";
};

export async function personViewer(request: Request): Promise<Viewer | Response> {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  if (!identity.verified || identity.kind !== "person") {
    return json({ error: "Folio opens for a signed-in person." }, 403);
  }
  return {
    sub: identity.sub,
    name: identity.name,
    email: identity.email,
    stage: identity.stage === "preview" ? "preview" : "production",
  };
}
