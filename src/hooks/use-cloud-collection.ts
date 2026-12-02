import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { listCloudItems, removeCloudItem, saveCloudItem, uploadCloudItems, type CloudKind } from "@/lib/cloud.functions";
import { imageIdsOf } from "@/lib/games";
import { deleteImages } from "@/lib/image-store";
import { upsertItem, type CollectionItem } from "@/lib/local-collection";

interface Options<T> {
  kind: CloudKind;
  owner: boolean;
  normalize: (raw: Partial<T>) => T;
  /** This browser's saved copy (read in an effect only). */
  loadLocal: () => T[];
  /** Keeps the browser copy in sync as a backup. */
  saveLocal: (items: T[]) => void;
}

/**
 * Collection stored in Firebase (Firestore), readable by everyone.
 * The first time the owner opens an empty cloud collection, the browser copy is uploaded.
 */
export function useCloudCollection<T extends CollectionItem>({ kind, owner, normalize, loadLocal, saveLocal }: Options<T>) {
  const [items, setItems] = useState<T[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const res = await listCloudItems({ data: { kind } }).catch(() => ({ json: "[]", error: "unavailable" }));
      let list = (JSON.parse(res.json) as Partial<T>[]).map((i) => normalize(i));
      if (res.error) {
        list = loadLocal();
        toast.error("Não foi possível carregar a coleção da nuvem; mostrando a cópia deste navegador.");
      } else if (list.length === 0 && owner) {
        const local = loadLocal();
        if (local.length) {
          await uploadCloudItems({ data: { kind, items: local } });
          list = local;
          toast.success(`${local.length} itens enviados para a nuvem.`);
        }
      } else if (owner) {
        saveLocal(list);
      }
      if (!cancelled) {
        setItems(list);
        setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, owner]);

  const save = useCallback(
    (item: T) => {
      const previous = items.find((i) => i.id === item.id);
      if (previous) {
        const keep = new Set(imageIdsOf(item));
        void deleteImages(imageIdsOf(previous).filter((id) => !keep.has(id)));
      }
      const next = upsertItem(items, item);
      setItems(next);
      saveLocal(next);
      saveCloudItem({ data: { kind, item } }).catch(() =>
        toast.error("Não foi possível salvar na nuvem."),
      );
    },
    [items, kind, saveLocal],
  );

  const remove = useCallback(
    (id: string) => {
      const item = items.find((i) => i.id === id);
      if (item) void deleteImages(imageIdsOf(item));
      const next = items.filter((i) => i.id !== id);
      setItems(next);
      saveLocal(next);
      removeCloudItem({ data: { kind, id } }).catch(() => toast.error("Não foi possível remover da nuvem."));
    },
    [items, kind, saveLocal],
  );

  return { items, ready, save, remove };
}
