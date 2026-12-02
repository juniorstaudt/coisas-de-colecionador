import { useCallback } from "react";

import { useCloudCollection } from "@/hooks/use-cloud-collection";
import type { CloudKind } from "@/lib/cloud.functions";
import { loadItems, saveItems, type CollectionItem } from "@/lib/local-collection";

/** Music/books: stored in Firebase, with a backup in this browser under its own key. */
export function useLocalCollection<T extends CollectionItem>(
  kind: CloudKind,
  key: string,
  normalize: (raw: Partial<T>) => T,
  owner: boolean,
) {
  const loadLocal = useCallback(() => loadItems(window.localStorage, key, normalize), [key, normalize]);
  const saveLocal = useCallback((items: T[]) => saveItems(window.localStorage, key, items), [key]);
  return useCloudCollection<T>({ kind, owner, normalize, loadLocal, saveLocal });
}
