import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadCorpus } from "@/lib/corpus";
import { corpusSnapshot } from "@/lib/corpus-version";
import { publicProfileText } from "@/lib/prompt";
import { requireFreshRetrievalIndex } from "@/lib/retrieval/load";
import { stageDeployCorpus } from "../scripts/stage-deploy-corpus";
import { corpusFixture } from "./fixtures/corpus";
import { retrievalCorpusFixture } from "./fixtures/retrieval-corpus";

describe("chat profile display fields", () => {
  it.each([
    ["tagline", 7],
    ["tagline", " "],
    ["tagline", null],
    ["proofPoints", "not an array"],
    ["proofPoints", [false]],
    ["proofPoints", [""]],
    ["proofPoints", ["one", "two", "three", "four"]],
  ])("rejects invalid %s value %j", async (field, value) => {
    const f = await corpusFixture();
    await f.put(f.dir, f.manifest.profile, JSON.stringify({ ...f.profile, [field]: value }));
    await expect(loadCorpus(f.dir)).rejects.toThrow(`profile.json: ${field}`);
  });

  it("loads and stages display fields without changing the profile snapshot or staling the index", async () => {
    const f = await retrievalCorpusFixture();
    const before = await loadCorpus(f.dir);
    expect(before.profile.tagline).toBeUndefined();
    expect(before.profile.proofPoints).toBeUndefined();

    const display = {
      tagline: "Builds fictional dock scheduling tools",
      proofPoints: ["Ran a lighthouse pilot", "Led a logistics team", "Shared results via pat@example.com"],
    };
    const expected = { ...display, proofPoints: [...display.proofPoints.slice(0, 2), "Shared results via [email removed]"] };
    await f.put(f.dir, f.manifest.profile, JSON.stringify({ ...f.profile, ...display }));
    const after = await loadCorpus(f.dir);
    expect(after.profile).toMatchObject(expected);
    expect(corpusSnapshot(after)).toEqual(corpusSnapshot(before));
    expect(publicProfileText(after.profile)).toBe(publicProfileText(before.profile));
    expect((await requireFreshRetrievalIndex(f.dir)).indexVersion).toBe(f.index.indexVersion);

    await stageDeployCorpus(f.dir, f.out);
    expect(JSON.parse(await readFile(path.join(f.out, "profile.json"), "utf8"))).toMatchObject(expected);
    expect((await loadCorpus(f.out)).version).toBe(before.version);
  });
});
