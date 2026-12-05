import { beforeEach, describe, expect, it, vi } from "vitest";

const fs = vi.hoisted(() => ({ requestIsOwner: vi.fn(), writeValuesVisible: vi.fn() }));
vi.mock("@/lib/firestore.server", () => fs);
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({
    inputValidator: (validate: (data: unknown) => unknown) => ({
      handler: (handle: (input: { data: unknown }) => Promise<unknown>) =>
        (input: { data: unknown }) => handle({ data: validate(input.data) }),
    }),
  }),
}));
import { saveValuesVisible } from "@/lib/cloud.functions";

describe("shared financial visibility", () => {
  beforeEach(() => vi.clearAllMocks());
  it("rejects changes outside Modo dono", async () => {
    fs.requestIsOwner.mockResolvedValue(false);
    await expect(saveValuesVisible({ data: { valuesVisible: false } })).rejects.toThrow("Somente o dono");
    expect(fs.writeValuesVisible).not.toHaveBeenCalled();
  });
  it("persists the owner's hidden choice", async () => {
    fs.requestIsOwner.mockResolvedValue(true);
    await expect(saveValuesVisible({ data: { valuesVisible: false } })).resolves.toEqual({ valuesVisible: false });
    expect(fs.writeValuesVisible).toHaveBeenCalledWith(false);
  });
  it("persists the owner's shown choice", async () => {
    fs.requestIsOwner.mockResolvedValue(true);
    await expect(saveValuesVisible({ data: { valuesVisible: true } })).resolves.toEqual({ valuesVisible: true });
    expect(fs.writeValuesVisible).toHaveBeenCalledWith(true);
  });
});