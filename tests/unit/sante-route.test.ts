import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const faux = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => {} }));
vi.mock("@/lib/supabase/service", () => ({ creerClientService: () => ({ rpc: faux.rpc }) }));

async function route() {
  vi.resetModules();
  return (await import("@/app/api/sante/route")).GET;
}

beforeEach(() => {
  vi.useFakeTimers();
  faux.rpc.mockReset();
});
afterEach(() => vi.useRealTimers());

describe("/api/sante", () => {
  it("rafale de requêtes : une seule vérification de la base par tranche de 10 secondes", async () => {
    faux.rpc.mockResolvedValue({ data: 1, error: null });
    const GET = await route();
    const reponses = await Promise.all(Array.from({ length: 50 }, () => GET()));
    expect(reponses.every((r) => r.status === 200)).toBe(true);
    expect(faux.rpc).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(10_000);
    await GET();
    expect(faux.rpc).toHaveBeenCalledTimes(2);
  });

  it("base en erreur ou injoignable : 503, puis retour à la normale après 10 secondes", async () => {
    faux.rpc.mockResolvedValueOnce({ data: null, error: { message: "TEST_panne" } }).mockRejectedValueOnce(new Error("TEST_reseau")).mockResolvedValue({ data: 1, error: null });
    const GET = await route();
    const r = await GET();
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ ok: false, base: "indisponible" });
    vi.advanceTimersByTime(10_000);
    expect((await GET()).status).toBe(503);
    vi.advanceTimersByTime(10_000);
    expect((await GET()).status).toBe(200);
  });
});
