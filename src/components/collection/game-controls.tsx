import { createContext, useContext, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { gameGenres, maskDate, parseMaskedDate } from "@/lib/games";

export const ValuesVisibleContext = createContext(true);
export function MoneyValue({ value }: { value: string }) {
  return <span>{useContext(ValuesVisibleContext) ? value : "••••••"}</span>;
}

export function MaskedDateField({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) {
  return <input id={id} inputMode="numeric" placeholder="dd/mm/aaaa" maxLength={10} value={value} className="field"
    onChange={(event) => {
      const next = maskDate(event.target.value);
      event.target.setCustomValidity(parseMaskedDate(next) === null ? "Informe uma data válida (dd/mm/aaaa)." : "");
      onChange(next);
    }} />;
}

export function GenreSelect({ value, options, onChange }: { value: string; options: string[]; onChange: (value: string) => void }) {
  const [newGenre, setNewGenre] = useState("");
  const selected = gameGenres(value);
  const all = [...new Set([...options, ...selected])].sort((a, b) => a.localeCompare(b, "pt-BR"));
  return <div id="genre" role="group" aria-label="Gênero" className="field space-y-2">
    <div className="max-h-40 space-y-1 overflow-y-auto">
      {all.map((genre) => <label key={genre} className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={selected.includes(genre)} onChange={(event) => onChange((event.target.checked ? [...selected, genre] : selected.filter((item) => item !== genre)).join(" · "))} />{genre}
      </label>)}
    </div>
    <div className="flex gap-2">
      <input aria-label="Novo gênero" placeholder="Novo gênero" className="field field-compact min-w-0 flex-1" value={newGenre} onChange={(event) => setNewGenre(event.target.value)} />
      <Button type="button" variant="tool" size="icon" aria-label="Adicionar gênero" title="Adicionar gênero" disabled={!newGenre.trim()} onClick={() => { onChange([...new Set([...selected, ...gameGenres(newGenre)])].join(" · ")); setNewGenre(""); }}><Plus /></Button>
    </div>
  </div>;
}