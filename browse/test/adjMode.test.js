import { beforeEach, describe, expect, it } from "vitest";
import {
  Charity,
  Grant,
  bandById,
  bandIsAdj,
  defaultBandId,
  nextHostedBandId,
  shardId,
} from "../models.js";
import { isGraphKey } from "../graphIdentity.js";
import presets from "../presets.js";
import { IDS, buildGatesGraph } from "./gatesGraph.js";

describe("All adjacency loader", () => {
  let g;
  beforeEach(() => {
    g = buildGatesGraph();
  });

  it("default band is All adjacency, with no deeper notch", () => {
    expect(defaultBandId()).toBe("all");
    expect(bandIsAdj(bandById("all"))).toBe(true);
    expect(bandIsAdj(bandById("10M"))).toBe(false);
    expect(nextHostedBandId("all")).toBeNull();
  });

  it("adjShardUrl stays on GTB; hub zips are same-origin on the site CDN", () => {
    expect(g.vm.adjShardUrl(585)).toBe(
      "https://www.grumpytechbro.com/browse/tsv_chunks/adj/shard_585.tsv.zip"
    );
    expect(g.vm.adjHubUrl("hub_313_562618866_out_0.tsv.zip")).toBe(
      "/browse/tsv_chunks/hubs/hub_313_562618866_out_0.tsv.zip"
    );
    expect(g.vm.adjHubUrl("usg.tsv.zip")).toBe(
      "/browse/tsv_chunks/hubs/usg.tsv.zip"
    );
  });

  it("NED Hydra preset is eight graph keys", () => {
    const ned = presets.find((p) => /NED Hydra/i.test(p.title));
    expect(ned).toBeTruthy();
    expect(ned.eins).toHaveLength(8);
    for (const e of ned.eins) {
      expect(isGraphKey(e)).toBe(true);
      expect(e).not.toMatch(/-/);
    }
  });

  it("addToShowList keeps an unknown EIN only in adjMode", () => {
    g.vm.addToShowList("123456789");
    expect(g.vm.getShowList().some((s) => s.startsWith("123456789"))).toBe(
      false
    );
    g.vm.adjMode = true;
    g.vm.addToShowList("123456789");
    expect(g.vm.getShowList()[0]).toMatch(/^123456789~/);
  });

  it("computeURLParams omits pending show-list ids until they are placed", () => {
    g.vm.adjMode = true;
    g.vm.showList = { 123456789: [5, 5] };
    expect(g.vm.computeURLParams().getAll("e")).toEqual([]);
  });

  it("ensureAdj no-ops outside adjMode", async () => {
    g.vm.fetchAdjShard = async () => {
      throw new Error("fetched");
    };
    await g.vm.ensureAdj(IDS.trust);
  });

  it("ensureAdj skips a complete member", async () => {
    g.vm.adjMode = true;
    g.nodes.trust.adjComplete = true;
    let fetched = false;
    g.vm.fetchAdjShard = async () => {
      fetched = true;
    };
    await g.vm.ensureAdj(IDS.trust);
    expect(fetched).toBe(false);
  });

  it("ensureAdj fetches the FNV shard for a missing EIN", async () => {
    g.vm.adjMode = true;
    delete Charity.charityLookup[IDS.trust];
    const shards = [];
    g.vm.fetchAdjShard = async (s) => {
      shards.push(s);
    };
    await g.vm.ensureAdj(`${IDS.trust}~5~5`);
    expect(shards).toEqual([shardId(IDS.trust, 1024)]);
    expect(shards[0]).toBe(585);
  });

  it("ensureAdjMany unique-strips tails and fetches in parallel", async () => {
    g.vm.adjMode = true;
    const seen = [];
    g.vm.ensureAdj = async (id) => {
      seen.push(id);
    };
    await g.vm.ensureAdjMany([
      `${IDS.trust}~5~5`,
      IDS.trust,
      IDS.foundation,
    ]);
    expect(seen).toEqual([IDS.trust, IDS.foundation]);
  });

  it("hydrateAdjFromURL unions URL e= with the show list", async () => {
    g.vm.adjMode = true;
    g.vm.showList = { [IDS.trust]: [5, 5] };
    const seen = [];
    g.vm.ensureAdjMany = async (ids) => {
      seen.push(...ids.map((id) => String(id).split(/[:~]/)[0]));
    };
    await g.vm.hydrateAdjFromURL(new URLSearchParams(`e=${IDS.foundation}`));
    expect(seen).toEqual(
      expect.arrayContaining([IDS.foundation, IDS.trust])
    );
  });

  it("empty URL does not parseQueryParams-wipe a pending show list", async () => {
    g.vm.adjMode = true;
    g.vm.showList = { [IDS.trust]: [5, 5] };
    g.vm.ensureAdjMany = async () => {};
    g.vm.parseQueryParams = () => {
      throw new Error("empty URL must not parseQueryParams");
    };
    await g.vm.hydrateAdjFromURL(new URLSearchParams("s=3&X=2&Y=2"));
    expect(g.vm.getShowList()[0]).toMatch(new RegExp(`^${IDS.trust}~`));
  });

  it("URL e= hydrates then parseQueryParams", async () => {
    g.vm.adjMode = true;
    const seen = [];
    g.vm.ensureAdjMany = async (ids) => {
      seen.push(...ids);
    };
    let parsed = false;
    const orig = g.vm.parseQueryParams.bind(g.vm);
    g.vm.parseQueryParams = (p) => {
      parsed = true;
      return orig(p);
    };
    await g.vm.hydrateAdjFromURL(new URLSearchParams("e=123456789"));
    expect(seen.some((id) => String(id).startsWith("123456789"))).toBe(true);
    expect(parsed).toBe(true);
  });

  it("loadPreset fetches before placing in replace mode", async () => {
    g.vm.adjMode = true;
    const order = [];
    g.vm.ensureAdjMany = async () => {
      order.push("fetch");
    };
    const set = g.vm.setShowList.bind(g.vm);
    g.vm.setShowList = (list) => {
      order.push("place");
      return set(list);
    };
    await g.vm.loadPreset({ title: "X", eins: [IDS.trust] }, "replace");
    expect(order).toEqual(["fetch", "place"]);
  });

  it("loadPreset strips dashes before fetch", async () => {
    g.vm.adjMode = true;
    const seen = [];
    g.vm.ensureAdjMany = async (ids) => {
      seen.push(...ids);
    };
    await g.vm.loadPreset({ eins: ["52-1344831"] }, "add");
    expect(seen).toContain("521344831");
  });

  it("stub member upgrade sets adjComplete", () => {
    const stub = Charity.buildCharityFromRow({
      filer_ein: "123456789",
      name: "STUB ORG",
      adj_role: "stub",
      org_type: "501(c)(3)",
      xml_name: "2024_public.xml",
    });
    expect(stub.adjComplete).toBe(false);
    const member = Charity.buildCharityFromRow({
      filer_ein: "123456789",
      name: "STUB ORG",
      adj_role: "member",
      org_type: "501(c)(3)",
      xml_name: "2024_public.xml",
    });
    expect(member).toBe(stub);
    expect(stub.adjComplete).toBe(true);
  });

  it("duplicated adj edges do not double-count when accumulate is off", () => {
    const row = {
      filer_ein: IDS.foundation,
      grant_ein: IDS.mit,
      amt: 7,
    };
    const first = Grant.loadGrantRow(row, "regular");
    expect(first.amt).toBe(7);
    Grant.loadGrantRow(row, "regular", { accumulate: false });
    expect(first.amt).toBe(7);
    Grant.loadGrantRow(row, "regular");
    expect(first.amt).toBe(14);
  });

  it("ensureAdjOverflow skips hub pages while enough invisible grants remain", async () => {
    g.vm.adjMode = true;
    g.vm.adjOverflow[IDS.usg] = { out: ["hub_a.zip", "hub_b.zip"] };
    Grant.loadGrantRow(
      { filer_ein: IDS.usg, grant_ein: IDS.trust, amt: 3 },
      "gov"
    );
    Grant.loadGrantRow(
      { filer_ein: IDS.usg, grant_ein: IDS.foundation, amt: 2 },
      "gov"
    );
    Grant.loadGrantRow(
      { filer_ein: IDS.usg, grant_ein: IDS.mit, amt: 1 },
      "gov"
    );
    expect(g.nodes.usg.invisibleGrants.length).toBeGreaterThanOrEqual(3);
    const fetched = [];
    g.vm.fetchAdjHub = async (name) => {
      fetched.push(name);
    };
    await g.vm.ensureAdjOverflow(IDS.usg);
    expect(fetched).toEqual([]);
    expect(g.vm.adjOverflow[IDS.usg].out).toEqual(["hub_a.zip", "hub_b.zip"]);
  });

  it("ensureAdjOverflow fetches one overflow page when nothing is left to reveal", async () => {
    g.vm.adjMode = true;
    g.vm.adjOverflow[IDS.usg] = { out: ["hub_a.zip", "hub_b.zip"] };
    const fetched = [];
    g.vm.fetchAdjHub = async (name) => {
      fetched.push(name);
    };
    await g.vm.ensureAdjOverflow(IDS.usg);
    expect(fetched).toEqual(["hub_a.zip"]);
    expect(g.vm.adjOverflow[IDS.usg].out).toEqual(["hub_b.zip"]);
    await g.vm.ensureAdjOverflow(IDS.usg);
    expect(fetched).toEqual(["hub_a.zip", "hub_b.zip"]);
    expect(g.vm.adjOverflow[IDS.usg]).toBeUndefined();
  });

  it("ensureAdj for USG fetches usg.tsv.zip even if 001 already exists", async () => {
    g.vm.adjMode = true;
    g.nodes.usg.adjComplete = true;
    const hubs = [];
    g.vm.fetchAdjHub = async (name) => {
      hubs.push(name);
    };
    g.vm.fetchAdjShard = async () => {
      throw new Error("USG must not fetch shard 308");
    };
    await g.vm.ensureAdj("001~5~5");
    expect(hubs).toEqual(["usg.tsv.zip"]);
  });

  it("synthetic USG in adjMode stays incomplete until the hub member row", () => {
    g.vm.adjMode = true;
    delete Charity.charityLookup[IDS.usg];
    const gov = Charity.buildCharityFromRow({
      filer_ein: IDS.usg,
      filer_name: "US Government",
      xml_name: "The Beast",
      org_type: "USG",
    });
    expect(gov.adjComplete).toBe(false);
    Charity.buildCharityFromRow({
      filer_ein: IDS.usg,
      filer_name: "US Government",
      xml_name: "The Beast",
      org_type: "USG",
      adj_role: "member",
    });
    expect(gov.adjComplete).toBe(true);
  });

  it("requestBand unknown band is a no-op status", async () => {
    await expect(g.vm.requestBand("nope")).resolves.toEqual({
      status: "unknown",
      band: "nope",
    });
    expect(g.vm.loadedBand).toBe("all");
  });
});
