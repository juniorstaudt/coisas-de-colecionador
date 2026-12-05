// Server-only Firestore access with the service account (REST + WebCrypto, works on workerd).
import { useSession } from "@tanstack/react-start/server";

interface ServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
}

let cached: { token: string; exp: number } | null = null;

function account(): ServiceAccount {
  const raw = process.env["FIREBASE_SERVICE_ACCOUNT"];
  if (!raw) throw new Error("FIREBASE_SERVICE_ACCOUNT missing");
  return JSON.parse(raw) as ServiceAccount;
}

function b64url(bytes: Uint8Array | string): string {
  const s = typeof bytes === "string" ? bytes : String.fromCharCode(...bytes);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function accessToken(): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cached && cached.exp > now + 60) return cached.token;
  const sa = account();
  const pem = sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey(
    "pkcs8",
    der,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(
    JSON.stringify({
      iss: sa.client_email,
      scope: "https://www.googleapis.com/auth/datastore",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    }),
  );
  const sig = new Uint8Array(
    await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`${header}.${claims}`)),
  );
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${header}.${claims}.${b64url(sig)}`,
    }),
  });
  if (!res.ok) throw new Error(`Firebase token error ${res.status}: ${await res.text()}`);
  const json = (await res.json()) as { access_token: string; expires_in: number };
  cached = { token: json.access_token, exp: now + json.expires_in };
  return json.access_token;
}

function base(): string {
  return `https://firestore.googleapis.com/v1/projects/${account().project_id}/databases/(default)/documents`;
}

async function call(path: string, init: RequestInit = {}, allowMissing = false): Promise<Response> {
  const res = await fetch(`${base()}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${await accessToken()}`, "content-type": "application/json" },
  });
  if (!res.ok && !(allowMissing && res.status === 404)) throw new Error(`Firestore ${res.status}: ${await res.text()}`);
  return res;
}

interface Doc {
  name: string;
  fields?: { json?: { stringValue: string }; sort?: { integerValue: string } };
}

const enc = (id: string) => encodeURIComponent(id);

/** All items of a collection, newest first. */
export async function listDocs(kind: string): Promise<unknown[]> {
  const docs: Doc[] = [];
  let pageToken = "";
  do {
    const res = await call(`/${kind}?pageSize=300${pageToken ? `&pageToken=${pageToken}` : ""}`);
    const json = (await res.json()) as { documents?: Doc[]; nextPageToken?: string };
    docs.push(...(json.documents ?? []));
    pageToken = json.nextPageToken ?? "";
  } while (pageToken);
  return docs
    .sort((a, b) => Number(b.fields?.sort?.integerValue ?? 0) - Number(a.fields?.sort?.integerValue ?? 0))
    .map((d) => JSON.parse(d.fields?.json?.stringValue ?? "{}"));
}

function fields(item: { id: string }, sort: number) {
  return { json: { stringValue: JSON.stringify(item) }, sort: { integerValue: String(sort) } };
}

/** Saves one item; an existing item keeps its position. */
export async function putDoc(kind: string, item: { id: string }): Promise<void> {
  const existing = await call(`/${kind}/${enc(item.id)}`, {}, true);
  const sort =
    existing.status === 404
      ? Date.now()
      : Number(((await existing.json()) as Doc).fields?.sort?.integerValue ?? 0);
  await call(`/${kind}/${enc(item.id)}`, { method: "PATCH", body: JSON.stringify({ fields: fields(item, sort) }) });
}

export async function deleteDoc(kind: string, id: string): Promise<void> {
  await call(`/${kind}/${enc(id)}`, { method: "DELETE" }, true);
}

/** Uploads a whole list at once, keeping its order (first item on top). */
export async function putMany(kind: string, items: { id: string }[]): Promise<void> {
  const prefix = `projects/${account().project_id}/databases/(default)/documents`;
  for (let i = 0; i < items.length; i += 400) {
    const writes = items.slice(i, i + 400).map((item, j) => ({
      update: { name: `${prefix}/${kind}/${item.id}`, fields: fields(item, items.length - (i + j)) },
    }));
    await call(":commit", { method: "POST", body: JSON.stringify({ writes }) });
  }
}

/** True when this request carries the unlocked "modo dono" cookie. */
export async function readValuesVisible(): Promise<boolean> {
  const res = await call("/settings/display", {}, true);
  if (res.status === 404) return true;
  const doc = (await res.json()) as { fields?: { valuesVisible?: { booleanValue?: boolean } } };
  return doc.fields?.valuesVisible?.booleanValue === true;
}

export async function writeValuesVisible(valuesVisible: boolean): Promise<void> {
  await call("/settings/display?updateMask.fieldPaths=valuesVisible", {
    method: "PATCH",
    body: JSON.stringify({ fields: { valuesVisible: { booleanValue: valuesVisible } } }),
  });
}

/** True when this request carries the unlocked "modo dono" cookie. */
export async function requestIsOwner(): Promise<boolean> {
  const session = await useSession<{ owner?: boolean }>({
    password: process.env["SESSION_SECRET"]!,
    name: "colecionador-dono",
  });
  return session.data.owner === true;
}
