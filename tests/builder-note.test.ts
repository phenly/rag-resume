import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CorpusError, loadCorpus, resolveCorpusDir } from "@/lib/corpus";
import { buildRagSystemPrompt, buildSharedPromptPrefix, buildSystemPrompt, buildWideSystemPrompt, publicProfileText } from "@/lib/prompt";
import { loadRetrievalSnapshot, requireFreshRetrievalIndex } from "@/lib/retrieval/load";
import { stageDeployCorpus } from "../scripts/stage-deploy-corpus";
import { corpusFixture } from "./fixtures/corpus";
import { retrievalCorpusFixture } from "./fixtures/retrieval-corpus";

const MARK = "ZEBRA-LANTERN builder note paragraph.";

describe("profile builderNote", () => {
  it("loads an array of paragraphs and leaves it undefined when absent", async () => {
    const f = await corpusFixture();
    expect((await loadCorpus(f.dir)).profile.builderNote).toBeUndefined();
    await f.put(f.dir, f.manifest.profile, JSON.stringify({ ...f.profile, builderNote: ["One.", "Two."] }));
    expect((await loadCorpus(f.dir)).profile.builderNote).toEqual(["One.", "Two."]);
  });

  it.each([["a string", "One."], ["an empty paragraph", ["One.", "  "]], ["a non-string paragraph", ["One.", 2]], ["null", null]])(
    "rejects %s", async (_name, builderNote) => {
      const f = await corpusFixture();
      await f.put(f.dir, f.manifest.profile, JSON.stringify({ ...f.profile, builderNote }));
      await expect(loadCorpus(f.dir)).rejects.toBeInstanceOf(CorpusError);
    });

  it("redacts contact details for display", async () => {
    const f = await corpusFixture();
    await f.put(f.dir, f.manifest.profile, JSON.stringify({ ...f.profile, builderNote: ["Write to pat@example.com or 555-010-1234."] }));
    expect((await loadCorpus(f.dir)).profile.builderNote).toEqual(["Write to [email removed] or [phone removed]."]);
  });

  it("the sample corpus carries a fictional note", async () => {
    const note = (await loadCorpus(resolveCorpusDir({}))).profile.builderNote;
    expect(note?.length).toBeGreaterThan(1);
    expect(note?.join(" ")).toMatch(/\bI built\b/);
  });

  it("does not change the corpus version, so a note edit never stales the retrieval index", async () => {
    const f = await retrievalCorpusFixture();
    const before = await loadCorpus(f.dir);
    await f.put(f.dir, f.manifest.profile, JSON.stringify({ ...f.profile, builderNote: [MARK] }));
    const after = await loadCorpus(f.dir);
    expect(after.profile.builderNote).toEqual([MARK]);
    expect(after.version).toBe(before.version);
    expect((await requireFreshRetrievalIndex(f.dir)).indexVersion).toBe(f.index.indexVersion);
  });

  it("never enters a prompt, the retrieval units or the index", async () => {
    const f = await retrievalCorpusFixture();
    await f.put(f.dir, f.manifest.profile, JSON.stringify({ ...f.profile, builderNote: [MARK] }));
    const corpus = await loadCorpus(f.dir);
    const snapshot = await loadRetrievalSnapshot(f.dir);
    const units = snapshot.extraction.units;
    const sent = JSON.stringify([
      publicProfileText(corpus.profile), buildSharedPromptPrefix(corpus), buildSystemPrompt(corpus),
      buildRagSystemPrompt(corpus, units), buildWideSystemPrompt(corpus, units, units),
      snapshot, await requireFreshRetrievalIndex(f.dir),
    ]);
    expect(sent).not.toContain("ZEBRA-LANTERN");
  });

  it("is staged into the deployed profile.json with contacts redacted", async () => {
    const f = await retrievalCorpusFixture();
    await f.put(f.dir, f.manifest.profile, JSON.stringify({ ...f.profile, builderNote: [MARK, "Reach me at pat@example.com."] }));
    await stageDeployCorpus(f.dir, f.out);
    const staged = JSON.parse(await readFile(path.join(f.out, "profile.json"), "utf8"));
    expect(staged.builderNote).toEqual([MARK, "Reach me at [email removed]."]);
    expect((await loadCorpus(f.out)).profile.builderNote).toEqual(staged.builderNote);
  });
});
