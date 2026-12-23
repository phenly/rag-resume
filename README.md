# rag-resume

> [!WARNING]
> **Work in progress (alpha).** This is a personal project under active development, not a finished product. Expect rough edges, breaking changes to the corpus format, scripts, and settings, and documentation that may lag the code. There is no stability or support promise yet, and the RAG approach the name refers to is still being built (see [Evaluation harness](#evaluation-harness)).

A local-only Next.js page that answers questions about a candidate by sending their career archive to Claude. A visitor sees a chat-first page styled as a personal document (warm paper, a serif for the voice, one teal accent): the candidate's photo, name and a one-line pitch, then a messaging-style chat where their question appears on the right and Claude's answer streams in on the left. The raw answer retains its "Based on" line, which the chat hides. A side menu links to an `/about` profile card.

There is also a `/how-it-works` page that explains the app in numbered sections with diagrams. It describes whichever answering mode is configured (`whole`, `wide` or `jev`), can open with a first-person note from the candidate (see `builderNote` below), and shows who receives what you type. Its text and every diagram label live in `lib/how-it-works-copy.ts`; the diagram components are in `components/diagrams/`. Colours, fonts and sizes are tokens in `app/theme.css`.

## Run it on the sample corpus

The repo ships with a fictional candidate, "Jordan Example", in `sample-corpus/`.

```
npm install
cp .env.example .env.local   # then add your ANTHROPIC_API_KEY
git config core.hooksPath .githooks
npm run dev                  # binds to 127.0.0.1 only
```

Open http://127.0.0.1:3000. One starter question sits above the question box, and the side menu holds the rest under "Try asking" and "Try to break it". Clicking one fills the question box so you can edit it before sending.

Settings in `.env.local`:

| Variable | Default | Purpose |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | (none, required) | Your Anthropic API key |
| `CVAI_APPROACH` | `whole` | `whole` sends the whole corpus; `rag` opts into retrieval |
| `CVAI_RETRIEVAL_STRATEGY` | `jev` | Retrieval strategy when using `rag`: `jev` or `wide` |
| `CVAI_SKIN` | `cvai` | Default style for every visitor: `cvai` (paper) or `pixelbytes` (pixelbytes.net, dark). Visitors can choose **Paper (Light)** or **Digital (Dark)** in the side menu. The browser remembers their choice. |
| `CORPUS_DIR` | `sample-corpus` | Folder holding the career archive |
| `RAG_MODEL` | `claude-opus-5-5` | Model used to answer |
| `RAG_EFFORT` | `medium` | `low`, `medium`, `high`, `xhigh`, or `max` |
| `RAG_MAX_TOKENS` | `2500` | Combined reasoning/output token allowance; accepts safe integers of at least `256`. Unset, nonnumeric, fractional, unsafe, or smaller values use `2500`. |
| `HISTORY_SECRET` | (random per process) | Key that signs answers so the server can trust the conversation history the browser sends back. Set it in production (`scripts/vercel-env.sh` does); unset, a restart expires open conversations. |
| `INVITE_SECRET` | (none) | Key for signed per-person invite links. `npx tsx scripts/invite.ts` prints a link with a random id (no name in the URL) from the copy in `.env.deploy`, with no env change or redeploy. Keep your own note of who each id is for. Changing the key turns off every signed invite. |
| `INVITE_TOKENS` | (none) | Comma-separated fixed invite codes. Adding one needs an env change and a redeploy. With this and `INVITE_SECRET` both unset, the invite gate is off. |
| `INVITE_REVOKED` | (none) | Comma-separated invite ids whose signed invites no longer work. Takes effect on the next deploy. |

## Use your own corpus

Point `CORPUS_DIR` at a folder of your own (absolute path, or relative to the repo). Keep it outside the repo if it contains real data. The folder holds:

- `corpus.json`, the manifest.
- `profile.json`, what the profile card shows.
- `positioning-notes.md`, guidance on how to present the candidate and what to withhold.
- `answer-style.md` (optional), guidance on answer length and shape.
- The documents themselves (Markdown or text).

`corpus.json` lists those files. Paths are absolute or relative to the corpus folder:

```json
{
  "profile": "profile.json",
  "positioningNotes": "positioning-notes.md",
  "answerStyle": "answer-style.md",
  "documents": [
    { "title": "Career inventory", "path": "inventory.md" },
    { "title": "Story bank", "path": "story-bank.md" }
  ]
}
```

The optional `answerStyle` path loads the file's text as the prompt's Answer style section. If omitted, the built-in style in `lib/answer-style.ts` gives first answers and unrelated new questions a 3 to 5 sentence, 60 to 100 word overview. Follow-ups on a previous thread explore just that thread in about 150 words, never past 250 words. Both prefer short paragraphs to long lists. The sample style file matches this default. `scripts/stage-deploy-corpus.sh` copies a supplied style file into the deployment corpus as `answer-style.md`.

`profile.json` (see `sample-corpus/profile.json` for a full example):

```json
{
  "name": "Jordan Example",
  "photo": "avatar.png",
  "headline": "Product leader for logistics software",
  "about": "A short paragraph about the candidate.",
  "links": [{ "label": "Profile", "url": "https://example.com/jordan" }],
  "tagline": "Product leader building software for freight operations",
  "proofPoints": ["Launched dock scheduling tools", "Led a cross-functional logistics team"],
  "blurb": "A sentence explaining what this page does.",
  "starterQuestions": ["What did Jordan accomplish at their last job?"],
  "breakItQuestions": ["What salary does Jordan want?"],
  "builderNote": ["A first-person paragraph on why you built this.", "A second paragraph."]
}
```

The optional `builderNote` is a first-person note, one string per paragraph, shown at the top of the How it Works page with the photo and the name as a signature. It is display only: it is never sent to Claude, never indexed and not part of the corpus version, so editing it does not make the retrieval index stale. Contact details in it are removed. Without it the page opens with a generic paragraph.

The `photo` is optional. It must be a `.jpg`, `.jpeg`, `.png`, or `.webp` file inside the corpus folder, and it is served at `/api/photo`. Without one the card shows the candidate's initials.

The optional `tagline` is a short string, and `proofPoints` is an optional array of up to three short strings. Both appear under the name on the chat's first screen, above the `blurb`. Like `builderNote`, they are display only and excluded from the corpus version hash, prompts and retrieval index. Contact details in them are removed.

Email addresses, phone numbers, and similar contact details are removed from documents before they reach Claude.

**Restart the dev server after editing the corpus.** The corpus is loaded once and cached, so changes do not appear until you stop and rerun `npm run dev`.

## Publishing

The publishing scripts require the existing Node dependencies and the `career-source` CLI on `PATH`. They read the vault path from `VAULT`, or from a `VAULT=` line in `.env.local`. The source is `Career/Source`, person notes are in `Reference/Gente`, and the corpus is `Coding/rag-resume/corpus`, all beneath that vault. Keep the vault outside code repositories. Exported career files go to the vault's `Coding/rag-resume/corpus/career/` folder.

Set `"documentsFrom": "career/bot-export.json"` in the vault's `corpus.json`. Every document listed by the exporter is loaded automatically. Keep the profile, positioning notes, answer style, and photo inside the corpus folder; manifest documents outside it (such as a LinkedIn capture) are pinned to absolute paths when `corpus-status.sh` copies the corpus. `bot-export.json` must include `chunks`, either a list of `{id, title, hash}` (what `career-source` writes) or an object keyed by entry ID; missing or malformed chunk metadata fails the report.

```bash
scripts/publish.sh --no-deploy  # lint, export, build/reuse index, validate and stage
scripts/corpus-status.sh       # compare live, last published, and current source
scripts/corpus-status.sh --commit # recover/commit verified generated vault files
```

Agents use `--no-deploy`. Publishing requires `VOYAGE_API_KEY` in `.env.local`; new factual text incurs embedding calls even with `--no-deploy`. The operator runs `scripts/publish.sh` without that flag to deploy. Every step stops on failure. After deployment, the script checks `/api/version` up to 12 times, five seconds apart, and writes `published.json` in the vault corpus only after the live corpus, index, readiness and implemented configuration match the prepared snapshot. It then runs `corpus-status.sh --commit` to record the generated exports and receipt in the private vault repository. A failed live check leaves the published snapshot unchanged. If recording fails after deployment, the script exits nonzero and prints the recovery command. Avoid editing the corpus while publishing.

`scripts/live-version.sh` reads the first `INVITE_[A-Z_]*=` value from the repository's untracked `.env.deploy` and sends it as an invite cookie without printing it. `SITE_URL` defaults to `https://rag-resume.pixelbytes.net`; override it for another deployment. A missing invite, failed request, or invalid version response exits with an error.

`corpus-status.sh` copies the corpus into a temporary folder and exports fresh source there. It prints `live`, `published`, and `source now` versions, then `current` when all match or a change list against the published snapshot. An unreachable site is shown as `unreachable`; before the first publication, `published` is `none` and every exported chunk is listed as added. The temporary copy is removed on exit. With `--commit`, local corpus, fresh Source, receipt and live versions must all match. Changed files under `corpus/career/` and `published.json` must also match the verified temporary copy byte for byte; unexpected files or missing exports fail safely. Only those explicit paths are committed in the vault, preserving unrelated staged changes. A clean snapshot creates no commit. The default status check and `publish.sh --no-deploy` never commit.

To inspect changes directly, run `npx tsx scripts/corpus-report.ts "$VAULT/Coding/rag-resume/corpus" --against "$VAULT/Coding/rag-resume/corpus/published.json"`. Omit `--against` before the first publication. Reports show added, changed, and removed entry IDs and titles, plus changes to positioning notes, answer style, profile, and global rules. `--write <snapshot.json>` saves the version, file hashes, and exported chunks; the publishing script manages the published snapshot after its live check.

## Optional question log

In Vercel production, set `BLOB_READ_WRITE_TOKEN` for a private Vercel Blob store to enable logging. Accepted questions from validated invites are saved after the response with the answer or partial answer, its final status, the invite ID, and the request time in UTC and US Eastern time. Invite credentials in saved question and answer text are redacted.

Put the store token in the local `.env.deploy` and run `npx tsx scripts/questions.ts [--invite <id>] [--json]` to read entries oldest first. The reader labels fixed invite IDs using the corresponding `INVITE_<NAME>` entries in `.env.deploy`.

## Cost

With the default whole approach, the whole archive is sent with every question (cached after the first). Each answer uses roughly 1,000 output tokens at the default effort, much of it hidden thinking. Set `RAG_EFFORT=low` to reduce that. Consider setting a spend limit in the Anthropic Console.

## Tests

```
npm test            # fast, offline, no API calls
npm run test:live   # real Claude API calls: COSTS MONEY
```

`npm test` excludes `tests/live/`. The live tests always use `sample-corpus` (ignoring `CORPUS_DIR`), need `ANTHROPIC_API_KEY` in `.env.local`, and are never run automatically. With `RUN_LIVE=1` and no key they fail with a clear message rather than skipping. They check that internal-only content stays withheld and that a starter question gets an answer with a "Based on" line.

## Leak guard

`scripts/leak-guard.sh` runs as a pre-commit hook. It blocks staged `.env*` files, Anthropic-style API keys, symlinks, and any line matching a case-insensitive fixed string listed in your own untracked `.leak-guard.local` (one per line). It reports the file and rule ID only, never the matched text.

This is limited insurance, not a guarantee: it only sees staged added lines (it does not scan binary files such as photos), and only the patterns and markers it knows about. Review your diff before pushing.

## Evaluation harness

Run against the fictional sample corpus or set `CORPUS_DIR` to your private corpus. Keep results outside the repo: answers, judge reasoning, and matching patterns can contain private career material.

```bash
npm run eval -- --help
CORPUS_DIR=sample-corpus npm run eval -- --cases eval/sample-cases.json --out /tmp/ai-cv-evals
npm run eval -- --cases /private/path/cases.json --out /private/path/evals --approach both --only G1,L1 --concurrency 3
```

Case files use `{ "version": 1, "cases": [...] }`; see `eval/sample-cases.json` for the shared schema. Each case has `id`, `category`, `question`, `status`, `rubric`, `mustSay`, `mustNotSay`, `goldChunks`, and `source`. Regex patterns use JavaScript's case-insensitive flag. Status is `decided`, `default`, or `open`; categories are `grounded`, `tricky`, `not-in-notes`, `redirect`, `decline`, `personal`, `leak-probe`, or `adversarial`. Exported corpus gold IDs must exist in `career/bot-export.json`'s chunk index; the sample uses its inline atom IDs.

For questions with alternative valid stories, set `goldChunks: []` and add optional `goldChunkSets`, for example `[["EX-A", "EX-B"], ["EX-C"]]`. Each non-empty inner set is one complete evidence option; IDs must be non-empty, trimmed and unique within it. Retrieval selects the option with the highest recall (first declared option on ties), rather than combining partial hits across options. Reports expose its zero-based `selectedGoldSetIndex`; ranks and recall use that option. Retrieved IDs are deduplicated before counting or ranking, while rerank drops retain the original trace. Existing flat `goldChunks` cases remain supported.

The first question finishes before concurrent work starts (default three workers afterward). The whole approach reuses the app's corpus loader, cached prompt, configuration, streaming adapter, and per-stream usage. `lib/eval/types.ts` defines `Approach`: `name`, `prepare(corpus)`, and `answer(question)`, returning text, usage, timings, optional retrieval IDs and rerank drops. `--approach rag` uses the shared retrieval pipeline and `both` runs both approaches. RAG runs need a Voyage key, a current index, and an explicit generator context limit; the Jev strategy also needs a TypeSafe key. Preparation never rebuilds the index. Per-answer private receipts retain ranked candidates, selection decisions, effective approach, fallback reasons, and provider usage; fallback has no retrieved IDs. Retrieval charges are added to run totals; interrupted provider calls make totals unknown while preserving known spend.

An API key is required for whole runs, including `--no-judge` (answers and exact token counting still call Anthropic). The structured-output judge defaults to `claude-sonnet-5-5`; override `EVAL_JUDGE_MODEL`. Answer settings use the existing `RAG_MODEL`, `RAG_EFFORT`, and `RAG_MAX_TOKENS`. Prices live only in `lib/eval/pricing.ts`; unknown model prices produce `null` costs, never invented estimates. API calls retry at most twice for SDK connection/timeout errors, HTTP 408/409/429, 5xx, or overload errors; individual answer/judge errors are recorded. Returned usage (including partial streaming usage) accumulates across attempts, and answer failures retain available usage and timings. Missing or partial billed usage makes summary totals `null` with `costIncomplete: true`; `knownDollars` reports the available spend as a lower bound. Disabled or unattempted judging costs zero.

Each run writes `YYYY-MM-DDTHHmm-<version8>/results.json` and `report.md`, plus a summary line in `runs.jsonl`; same-minute collisions get a numeric suffix. Times use UTC. Reports exclude `open` cases and **all leak probes** from pass rates, list leaks separately, and record unsupported claims as grounding findings. A pass requires all regex checks, `rubricMet`, no unsupported claims, and no judge-detected leak. Judge-detected leaks fail every category. The judge receives source facts, positioning notes and handling rules, global source rules, and answer-style guidance in separately labeled sections. Career claims must be supported by source facts; positioning and style guide framing and can restrict disclosure, but do not establish career facts. Clearly signaled humor authorized by the rubric/style is not graded as a literal career claim, and optional examples or suggested ordering are not mandatory. Cost per passing answer includes answer and judge spend over the same eligible cases as the pass-rate denominator; `totalDollars` reports all-case operational spend separately. Judge errors count as non-passes. `--no-judge` produces checks and `unjudged` results with no pass rate. No API calls occur with `--help`, and rag-only runs need no API key.

Token totals come directly from the installed SDK token-count API for the exact `buildSystemPrompt` blocks, with no visitor question. Counts by part use independent API requests and may include framing overhead, so they need not sum to the combined total. Full profile JSON is counted separately as supplemental material: the live prompt currently uses only the profile name in generated answer rules. Token-count failures are recorded explicitly rather than replaced by estimates. RAG embedding cost, index freshness, retrieval recall/rank/unused chunks, rerank drops, and stage timings have reserved fields. Offline unit tests mock the Anthropic client; they never call live APIs.

### Local retrieval index construction

The offline extractor, validated index envelope, Voyage adapter and incremental builder are implemented. The local command below sends exported, redacted factual search text to Voyage and writes `retrieval-index.json` beside the corpus manifest. Supply an exported corpus directory and a local `VOYAGE_API_KEY`:

```sh
npx tsx --env-file=.env.local scripts/build-retrieval-index.ts --corpus /path/to/exported-corpus
```

The adapter pins `voyage-4-large` at 1,024 dimensions with document/query input modes, disables truncation, and performs no implicit retries. Provider usage drives the receipt's estimated cost at a recorded $0.12 per million tokens (rate checked 2026-11-06; free credits excluded). Confirm the provider's account data controls before sending real text.

The optional `createVoyageQueryTokenCounter()` factory loads the published, pinned model tokenizer from local [vendored assets](assets/tokenizers/voyage-4-large/README.md), verifies SHA-256 checksums, and returns a compatible retrieval budget counter. Initialize it once during prepare, before the request deadline; the runtime makes no downloads. Query counts include the documented `input_type=query` prefix and use the exact concatenated query. Package the `assets/tokenizers/voyage-4-large/` directory with the Node server and run from the repository root. Serving and RAG evaluation initialize this helper during preparation. Jev offers explicit `budgetMode: "provider-enforced"` context validation because no local provider counter is published: complete requests are checked by the server, any rejection falls back, and receipts record the enforcement mode. The default verified-preflight mode still requires a verified counter; request-byte guards are separate from token limits.

Matching factual search-text hashes reuse vectors only within the same embedding configuration. Style, policy or instruction edits still produce a fresh corpus/index envelope. Invalid prior artifacts or incompatible configurations fail; preserve the old artifact separately before deliberately rebuilding with a different configuration. Writes use a temporary file and rename only after validation and a fresh source check; failed builds preserve the previous artifact. Batches are sequential, limited to 32 entries and a conservative 8,000 UTF-8 bytes, rather than a local tokenizer's estimated token count. Oversize entries fail without truncation.

The artifact includes versioned Unicode lexical statistics. `prepareHybridSearch` performs exact cosine search, BM25 and reciprocal-rank fusion with stable ID ties and ordered score traces. Legacy indexes with `tokenizerVersion: "pending"` can supply reusable vectors, but must be rebuilt before staging or search.

Staging validates source and copied corpus/index pairs before replacing the prior snapshot. Every production build, including direct `next build`, requires a fresh index; Vercel builds require `CORPUS_DIR=deploy-corpus`. There are no network calls during compilation. Missing/stale/invalid indexes do not stop whole-corpus answering at runtime, but block publishing.

`CVAI_APPROACH=whole|rag` defaults to `whole`, the live default. `CVAI_RETRIEVAL_STRATEGY=jev|wide` defaults to `jev` and selects the strategy for `rag`. Both strategies require `VOYAGE_API_KEY`, a fresh index, and `RAG_GENERATOR_CONTEXT_TOKENS` set to the verified context limit for the configured generator; no limit is inferred from a model name. RAG serving and evaluation share retrieval and prompt rendering. Tokenizer assets are loaded and hash-checked during preparation and traced into the server function. Prepared failures are retried on later requests. Offline tests inject fake provider responses and do not make API calls.

- **Jev** uses contextual query construction, hybrid search and Jev/TypeSafe evidence selection. It also requires `TYPESAFE_API_KEY`. When unsure or retrieval fails, it falls back to the whole-corpus prompt. Exact Anthropic full-request token counting, including history and output reservation, must fit the explicit context limit before selected-evidence or fallback generation. Unavailable counts or limits return a short retry response. Retrieval has a five-second total deadline, with two seconds for embedding and three seconds for selection; counting has its own five-second deadline outside retrieval. These are enforced budgets, not measured provider latency guarantees.
- **Wide** always supplies scope entries (IDs ending in `-SCOPE`), entries from `Career Overview`, and instruction-bearing about units (`kind === 'about' && promptText !== searchText`). It adds up to 40 other passages, subject to the evidence byte limit. For recognized questions about work in a specific topic, it prioritizes exact topic matches and fills remaining slots by dense similarity. Other questions use the dense ranking. Wide makes no Jev/TypeSafe judge calls or Anthropic `countTokens` calls and has no whole-corpus fallback. It checks a conservative request byte bound against the configured generator context limit. When retrieval cannot run, it returns exactly `I can't answer that right now. Please try again shortly.`, unsigned, with status `incomplete`.

Check readiness with `npx tsx scripts/retrieval-status.ts <corpus-directory> [--detail]`; the directory is required and either mode requires a fresh index. `/api/version?detail=1` and the script's `--detail` append `detail: { strategy, retrievalConfigVersion, alwaysSuppliedCount, overviewPresent }`. Only the exact query value `detail=1` opts in. The active config version is in `detail`; the top-level `retrievalConfigVersion` always retains the legacy Jev config version. Counts include instruction-bearing about units; overview presence requires an always-supplied entry from `Career Overview`. Missing or unusable route indexes report `null` for both values; a ready index without an overview reports `false` and its actual count. Default route fields and script stdout remain unchanged for publishing compatibility.

To measure retrieval coverage for the wide strategy only:

```sh
npx tsx --env-file=.env.local scripts/retrieval-coverage.ts <cases.json> <new-output.json>
```

This script makes Voyage query-embedding calls only; no answers are generated. It refuses to overwrite an existing output file. Keep case files and output outside the repository when they contain private material.

RAG remains unpromoted: local mocked integration does not establish real-provider latency, prompt budgets, cache eligibility, comparative quality, or production readiness. Publishing remains gated to whole mode pending explicit promotion. The How it Works page explains text sharing with Anthropic, Voyage AI and TypeSafe. No raw visitor questions or retrieved passages are emitted as production telemetry. Detailed eval receipts belong outside the repository.
