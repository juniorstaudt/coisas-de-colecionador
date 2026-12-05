// The collection lives in Firestore. Anyone can read; only "modo dono" can write.
import { createServerFn } from "@tanstack/react-start";

export type CloudKind = "games" | "music" | "books";
const KINDS: CloudKind[] = ["games", "music", "books"];

function kindOf(value: unknown): CloudKind {
  if (KINDS.includes(value as CloudKind)) return value as CloudKind;
  throw new Error("Coleção inválida");
}

type Item = { id: string } & Record<string, unknown>;

function itemOf(value: unknown): Item {
  const v = value as Item;
  if (!v || typeof v !== "object" || typeof v.id !== "string" || !/^[\w.-]{1,200}$/.test(v.id)) {
    throw new Error("Item inválido");
  }
  return JSON.parse(JSON.stringify(v)) as Item;
}

async function ownerOnly() {
  const fs = await import("./firestore.server");
  if (!(await fs.requestIsOwner())) throw new Error("Somente o dono pode editar");
  return fs;
}

export const listCloudItems = createServerFn({ method: "GET" })
  .inputValidator((d: { kind: CloudKind }) => ({ kind: kindOf(d?.kind) }))
  .handler(async ({ data }) => {
    const fs = await import("./firestore.server");
    try {
      return { json: JSON.stringify(await fs.listDocs(data.kind)), error: null as string | null };
    } catch (e) {
      console.error(e);
      return { json: "[]", error: "unavailable" as string | null };
    }
  });

export const saveCloudItem = createServerFn({ method: "POST" })
  .inputValidator((d: { kind: CloudKind; item: object }) => ({ kind: kindOf(d?.kind), item: itemOf(d?.item) }))
  .handler(async ({ data }) => {
    await (await ownerOnly()).putDoc(data.kind, data.item);
    return { ok: true };
  });

export const saveValuesVisible = createServerFn({ method: "POST" })
  .inputValidator((data: { valuesVisible: boolean }) => {
    if (typeof data?.valuesVisible !== "boolean") throw new Error("Opção inválida");
    return { valuesVisible: data.valuesVisible };
  })
  .handler(async ({ data }) => {
    await (await ownerOnly()).writeValuesVisible(data.valuesVisible);
    return { valuesVisible: data.valuesVisible };
  });

export const removeCloudItem = createServerFn({ method: "POST" })
  .inputValidator((d: { kind: CloudKind; id: string }) => ({ kind: kindOf(d?.kind), id: itemOf({ id: d?.id }).id }))
  .handler(async ({ data }) => {
    await (await ownerOnly()).deleteDoc(data.kind, data.id);
    return { ok: true };
  });

/** One-time copy of the owner's browser collection into an empty cloud collection. */
export const uploadCloudItems = createServerFn({ method: "POST" })
  .inputValidator((d: { kind: CloudKind; items: unknown[] }) => ({
    kind: kindOf(d?.kind),
    items: (Array.isArray(d?.items) ? d.items : []).slice(0, 5000).map(itemOf),
  }))
  .handler(async ({ data }) => {
    const fs = await ownerOnly();
    if ((await fs.listDocs(data.kind)).length > 0) return { ok: false, reason: "not-empty" };
    await fs.putMany(data.kind, data.items);
    return { ok: true };
  });
