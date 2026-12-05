import { describe, expect, it } from "vitest";
import { CURRENCY_CHOICES, NEW_GAME_DEFAULTS, STATUSES, filterGames, gameGenres, genreOptions, maskDate, normalizeGame, parseMaskedDate, ratingLabel } from "@/lib/games";

const games = [normalizeGame({ id: "a", genre: "RPG · Ação", stars: "4.5", verdict: "Cinema" }), normalizeGame({ id: "b", genre: "Puzzle", stars: "", verdict: "" })];
const filters = { search: "", platform: "", status: "" };
describe("requested game fields and filters", () => {
  it("populates multiple genres from saved data without rewriting it", () => {
    expect(genreOptions(games)).toEqual(["Ação", "Puzzle", "RPG"]);
    expect(gameGenres("RPG · Ação")).toEqual(["RPG", "Ação"]);
    expect(games[0]?.genre).toBe("RPG · Ação");
  });
  it("filters by one genre of a multi-genre game", () => {
    expect(filterGames(games, { ...filters, genre: "Ação" }).map((game) => game.id)).toEqual(["a"]);
  });
  it("filters by the exact half-point rating", () => {
    expect(filterGames(games, { ...filters, stars: "4.5" }).map((game) => game.id)).toEqual(["a"]);
    expect(filterGames(games, { ...filters, stars: "4" })).toEqual([]);
  });
  it("filters by the saved verdict and combines filters", () => {
    expect(filterGames(games, { ...filters, verdict: "Cinema", genre: "Puzzle" })).toEqual([]);
    expect(filterGames(games, { ...filters, verdict: "Cinema" }).map((game) => game.id)).toEqual(["a"]);
  });
  it("filters unrated games", () => {
    expect(filterGames(games, { ...filters, stars: "unrated", verdict: "unrated" }).map((game) => game.id)).toEqual(["b"]);
  });
  it("masks purchase dates as dd/mm/aaaa and stores ISO dates", () => {
    expect(maskDate("03122026")).toBe("03/12/2026");
    expect(parseMaskedDate("03/12/2026")).toBe("2026-12-03");
    expect(parseMaskedDate("31/02/2026")).toBeNull();
    expect(parseMaskedDate("29/02/2024")).toBe("2024-02-29");
    expect(parseMaskedDate("")).toBe("");
  });
  it("preserves separate completion and platinum dates", () => {
    const game = normalizeGame({ beatenDate: "2026-12-03", platinumDate: "2026-12-04" });
    expect([game.beatenDate, game.platinumDate]).toEqual(["2026-12-03", "2026-12-04"]);
  });
  it("labels the card rating with the half-point value or says it has none", () => {
    expect(ratingLabel("3.5")).toBe("3,5/5");
    expect(ratingLabel("5")).toBe("5,0/5");
    expect(ratingLabel("")).toBe("Sem nota");
  });
  it("keeps the release date as saved", () => {
    expect(normalizeGame({ releaseDate: "2022-02-25" }).releaseDate).toBe("2022-02-25");
    expect(normalizeGame({}).releaseDate).toBe("");
  });
  it("preserves EAN as text including leading zeroes", () => {
    expect(normalizeGame({ ean: "0012345678901" }).ean).toBe("0012345678901");
  });
});

describe("new game defaults", () => {
  it("opens unplayed, unrated and priced in euros", () => {
    expect(NEW_GAME_DEFAULTS).toEqual({
      status: "Na Fila",
      difficulty: "",
      stars: "",
      verdict: "",
      currency: "EUR",
    });
  });
  it("offers Na Fila first among statuses and euros first among currencies", () => {
    expect(STATUSES[0]).toBe("Na Fila");
    expect(CURRENCY_CHOICES[0]).toBe("EUR");
  });
});
