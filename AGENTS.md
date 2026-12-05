<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Collections live in Firebase Firestore (one collection per kind, doc per item with the item JSON + sort), read publicly and written only through `src/lib/cloud.functions.ts`, which checks the "modo dono" cookie and uses the `FIREBASE_SERVICE_ACCOUNT` secret server-side (`firestore.server.ts`, REST + WebCrypto); the browser keeps a backup under the old localStorage keys (never rename them), and an owner opening an empty cloud collection uploads that backup once. Supabase is unused. Why: same collection on every device without user accounts.
- Uploaded photos (covers, gallery) are stored as blobs in IndexedDB via `src/lib/image-store.ts`; games keep only image ids, and removing a game or photo deletes its blobs. Why: localStorage is too small for images.
- Prices are stored exactly as paid with a per-game `currency` (BRL or EUR) and are never converted; the header shows `collectionTotals` per currency. Why: owner wants real totals per purchase currency, not live conversion.
- Theme: `dark` class on <html> is the SSR default; an inline head script removes it when the visitor chose light (`src/hooks/use-theme.ts`). Why: avoids a light/dark flash on load.
- Collection kinds are listed in `COLLECTION_KINDS` (games, music, books); each has its own model module (`games.ts`, `music.ts`, `books.ts`) and route, sharing `CollectionShell`; "Adicionar Item" navigates to the chosen route with `?novo=1`, which opens that page's form. Why: keeps each collection's fields independent.
- Collection business rules (currency rates, cost per hour, platinum, filters) live as pure functions in `src/lib/games.ts` with tests in `src/test/games.test.ts`. Why: keeps rules testable and separate from UI.
- The owner's spreadsheet lives as generated data in `src/data/imported-games.json` (built with `src/lib/spreadsheet-import.ts`) and is merged once per browser into the local collection, guarded by a localStorage flag. Why: the owner wanted the games in without signing in.
- Add/edit/delete controls show only in "modo dono": `src/lib/owner.functions.ts` checks the `OWNER_PASSWORD` secret on the server (constant-time) and stores the flag in an encrypted `useSession` cookie (`SESSION_SECRET`); the index loader reads it via `getOwnerStatus`. Why: simplest owner-only editing without user accounts.

- Game genres retain their legacy string storage and are split only for selection/filtering; dates use masked display inputs and ISO storage, and financial visibility is a presentation-only context. Why: new controls must not rewrite existing collection records.
- Shared money visibility lives in Firestore settings/display, read by collection loaders and changed only through an owner-checked server function; never change item prices to hide them. Why: visitors inherit the owner's presentation choice across devices.
