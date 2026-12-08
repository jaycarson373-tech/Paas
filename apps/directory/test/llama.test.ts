import { afterEach, describe, expect, it, vi } from "vitest";
import { match, venueStats, type Overview } from "../src/lib/llama";
import { VENUES } from "../src/shared/venues";

// Shapes captured 2026-12-07. /overview/derivatives went paid (HTTP 402); /overview/open-interest stayed free with "-perps" slugs.
const OI: Overview = { protocols: [
  { name: "Hyperliquid Perps", slug: "hyperliquid-perps", total24h: 5_014_118_361 },
  { name: "Pacifica Perps", slug: "pacifica-perps", total24h: 32_768_933 },
  { name: "edgeX Perps", slug: "edgex-perps", total24h: null },
  { name: "edgeX V2", slug: "edgex-v2", total24h: 106_004_376 },
] };
const venue = (id: string) => VENUES.find((v) => v.id === id)!;

describe("DefiLlama slug matching", () => {
  it("tries the -perps suffix for bare slugs", () => expect(match(venue("pacifica"), OI)).toBe(32_768_933));
  it("skips null totals and falls through to the next slug", () => expect(match(venue("edgex"), OI)).toBe(106_004_376));
});

describe("venueStats with a paywalled volume endpoint", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("stays live: OI from DefiLlama, volume from venue adapters", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      const u = String(url);
      if (u.includes("overview/derivatives")) return new Response('{"error":"payment required"}', { status: 402 });
      if (u.includes("overview/open-interest")) return Response.json(OI);
      if (u.includes("api.hyperliquid.xyz")) return Response.json([{ universe: [{ name: "BTC" }] }, [{ funding: "0.00001", markPx: "50000", openInterest: "10", dayNtlVlm: "123456789", impactPxs: null }]]);
      return new Response("down", { status: 503 });
    }));
    const s = await venueStats(true);
    const hl = s.get("hyperliquid")!;
    expect(hl.source).toBe("live");
    expect(hl.openInterestUsd).toBe(5_014_118_361);
    expect(hl.volume24hUsd).toBe(123_456_789);
    expect(s.get("variational")?.volume24hUsd).toBeUndefined(); // no adapter, no paid endpoint: blank, not a demo number
  });
});
