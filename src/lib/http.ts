export const PRIVATE_HEADERS = { "cache-control": "private, no-store" };

export function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: PRIVATE_HEADERS });
}

export function rejectMutation(request: Request): Response | null {
  if (request.headers.get("x-folio-client") !== "1") {
    return json({ error: "This request was blocked." }, 403);
  }
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return json({ error: "This request was blocked." }, 403);
  }
  return null;
}
