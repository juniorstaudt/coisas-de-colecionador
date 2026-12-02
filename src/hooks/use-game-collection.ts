import { useCloudCollection } from "@/hooks/use-cloud-collection";

import importedGames from "@/data/imported-games.json";
import { loadGames, normalizeGame, saveGames, type Game } from "@/lib/games";
import {
  CURRENCY_FIX_FLAG_KEY,
  IMPORT_FLAG_KEY,
  mergeImportedGames,
  restoreOriginalCurrencies,
} from "@/lib/spreadsheet-import";

const IMPORTED = (importedGames as Partial<Game>[]).map(normalizeGame);

/** This browser's games, with the owner's spreadsheet merged in once. */
function loadLocalGames(): Game[] {
  const storage = window.localStorage;
  let list = loadGames(storage);
  if (!storage.getItem(IMPORT_FLAG_KEY)) {
    list = mergeImportedGames(list, IMPORTED);
    storage.setItem(CURRENCY_FIX_FLAG_KEY, "1");
  } else if (!storage.getItem(CURRENCY_FIX_FLAG_KEY)) {
    list = restoreOriginalCurrencies(list, IMPORTED);
    storage.setItem(CURRENCY_FIX_FLAG_KEY, "1");
  } else {
    return list;
  }
  saveGames(storage, list);
  storage.setItem(IMPORT_FLAG_KEY, "1");
  return list;
}

/** Games live in Firebase; this browser keeps a backup copy (and the spreadsheet import). */
export function useGameCollection(owner: boolean) {
  const { items, ready, save, remove } = useCloudCollection<Game>({
    kind: "games",
    owner,
    normalize: normalizeGame,
    loadLocal: loadLocalGames,
    saveLocal: saveLocalGames,
  });
  return { games: items, ready, save, remove };
}

function saveLocalGames(list: Game[]) {
  saveGames(window.localStorage, list);
}
