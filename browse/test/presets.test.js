import { beforeEach, describe, expect, it } from "vitest";
import { isGraphKey } from "../graphIdentity.js";
import presets from "../presets.js";
import { buildGatesGraph } from "./gatesGraph.js";

const PRODUCTION_PRESETS_URL = "https://datarepublican.com/browse/presets.js";

/** Same flattening the Show Controls popup uses for add/replace clicks. */
function clickablePresets(data) {
  const out = [];
  for (const p of data || []) {
    if (p.eins) out.push(p);
    if (p.subcategories) {
      for (const s of p.subcategories) if (s.eins) out.push(s);
    }
  }
  return out;
}

function seedIds(preset) {
  return [
    ...new Set((preset.eins || []).map((e) => String(e).replace(/-/g, ""))),
  ];
}

function showIds(vm) {
  return vm.getShowList().map((s) => String(s).split(/[:~]/)[0]);
}

function parsePresetModule(src) {
  const m = String(src).match(/export\s+default\s+(\[[\s\S]*)/);
  if (!m) throw new Error("production presets.js has no export default array");
  return Function(`"use strict"; return ${m[1]}`)();
}

const clickable = clickablePresets(presets);

describe("preset catalog", () => {
  it("exposes clickable presets with unique titles and graph-key seeds", () => {
    expect(clickable.length).toBeGreaterThan(10);
    const titles = clickable.map((p) => p.title);
    expect(new Set(titles).size).toBe(titles.length);
    for (const p of clickable) {
      const ids = seedIds(p);
      expect(ids.length, p.title).toBeGreaterThan(0);
      for (const id of ids) {
        expect(isGraphKey(id), `${p.title} ${id}`).toBe(true);
      }
    }
  });

  it("local seed EINs match current production presets.js", async () => {
    const res = await fetch(PRODUCTION_PRESETS_URL);
    expect(res.ok, `GET ${PRODUCTION_PRESETS_URL} → ${res.status}`).toBe(true);
    const prod = clickablePresets(parsePresetModule(await res.text()));
    expect(clickable.map((p) => p.title)).toEqual(prod.map((p) => p.title));
    for (let i = 0; i < clickable.length; i++) {
      expect(seedIds(clickable[i]), clickable[i].title).toEqual(
        seedIds(prod[i])
      );
    }
  }, 20000);
});

describe("loadPreset add and replace", () => {
  let g;
  beforeEach(() => {
    g = buildGatesGraph();
    g.vm.adjMode = true;
    g.vm.ensureAdjMany = async () => {};
  });

  it.each(clickable.map((p) => [p.title, p]))(
    "replace %s seeds every EIN and only those EINs",
    async (_title, preset) => {
      await g.vm.loadPreset(preset, "replace");
      expect(showIds(g.vm).sort()).toEqual([...seedIds(preset)].sort());
      expect(g.vm.lastPresetTitle).toBe(preset.title);
      expect(g.vm.focusTip.title).toBe(preset.title);
    }
  );

  it("add unions two presets; replace drops the first", async () => {
    const a = clickable.find((p) => p.title === "Tesla Attacks");
    const b = clickable.find((p) => p.title === "Root of all Evil! the US Government");
    expect(a && b).toBeTruthy();
    await g.vm.loadPreset(a, "add");
    await g.vm.loadPreset(b, "add");
    expect(showIds(g.vm).sort()).toEqual(
      [...new Set([...seedIds(a), ...seedIds(b)])].sort()
    );
    await g.vm.loadPreset(a, "replace");
    expect(showIds(g.vm).sort()).toEqual([...seedIds(a)].sort());
    expect(showIds(g.vm)).not.toContain("001");
  });

  it("add of every clickable preset unions all unique seeds", async () => {
    const expected = new Set();
    for (const p of clickable) {
      await g.vm.loadPreset(p, "add");
      for (const id of seedIds(p)) expected.add(id);
    }
    expect(new Set(showIds(g.vm))).toEqual(expected);
  });

  it("Biggest Pharma replace places 0 inflows and 1 outflow", async () => {
    const pharma = clickable.find((p) => p.title === "Biggest Pharma");
    expect(pharma.sink).toBe("patientSubsidies");
    await g.vm.loadPreset(pharma, "replace");
    for (const piece of g.vm.getShowList()) {
      expect(piece).toMatch(/~0~1$/);
    }
  });
});
