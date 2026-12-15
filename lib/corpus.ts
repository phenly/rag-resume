import { readFile, realpath, stat } from "node:fs/promises";
import path from "node:path";
import { DEFAULT_ANSWER_STYLE } from "./answer-style";
import { redactContacts } from "./redact";
import { corpusVersion } from "./corpus-version";

export type Profile = {
  name: string;
  headline: string;
  about: string;
  links: { label: string; url: string }[];
  blurb: string; // "what is this" text under the links
  /** Display-only copy shown on the chat's first screen. */
  tagline?: string;
  proofPoints?: string[];
  photo?: string; // path relative to the corpus dir
  starterQuestions: string[];
  breakItQuestions: string[];
  /**
   * First-person note shown on the How it Works page, one string per paragraph, contacts already redacted.
   * Display only: it is never sent to a model, never indexed and not part of the corpus version.
   */
  builderNote?: string[];
};
export type CorpusDocument = { title: string; text: string }; // text already redacted
export type Corpus = {
  version: string;
  profile: Profile;
  answerStyle: string;
  positioningNotes: string;
  globalRules?: string;
  documents: CorpusDocument[];
  photoPath?: string; // absolute real path, validated; undefined when profile has no photo
};

export class CorpusError extends Error {
  entryTitle?: string;
  /** Server-side detail (may contain filesystem paths); never show to clients. */
  detail?: string;
  constructor(message: string, opts: { entryTitle?: string; detail?: string } = {}) {
    super(message);
    this.name = "CorpusError";
    this.entryTitle = opts.entryTitle;
    this.detail = opts.detail;
  }
}

/** CORPUS_DIR (relative values resolve against the repo root / cwd) or <repo>/sample-corpus. */
export function resolveCorpusDir(env: Record<string, string | undefined> = process.env): string {
  const configured = env.CORPUS_DIR?.trim();
  // The deploy bundles deploy-corpus/ explicitly (next.config.ts outputFileTracingIncludes), so
  // tell Turbopack not to trace this runtime path, which otherwise pulls the whole repo into the server output.
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), configured || "sample-corpus");
}

async function readText(dir: string, p: string, label: string, entryTitle?: string): Promise<string> {
  const full = path.resolve(dir, p);
  try {
    return await readFile(full, "utf8");
  } catch {
    throw new CorpusError(`Corpus ${label} is missing or unreadable`, {
      entryTitle,
      detail: full,
    });
  }
}

function parseJson(text: string, label: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new CorpusError(`Corpus ${label} is not valid JSON`);
  }
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === "string";
const isNonEmpty = (v: unknown): v is string => isStr(v) && v.trim() !== "";
const isStrArr = (v: unknown): v is string[] => Array.isArray(v) && v.every(isStr);

type Manifest = {
  profile: string;
  answerStyle?: string;
  positioningNotes: string;
  documentsFrom?: string;
  documents: { title: string; path: string }[];
};

function validateDocuments(documents: unknown, label: string): asserts documents is Manifest["documents"] {
  if (!Array.isArray(documents)) throw new CorpusError(`${label}: documents must be an array`);
  documents.forEach((d, i) => {
    if (!isObj(d) || !isNonEmpty(d.title) || !isNonEmpty(d.path))
      throw new CorpusError(`${label}: documents[${i}] needs a non-empty title and path`);
  });
}

function validateManifest(m: unknown): Manifest {
  if (!isObj(m)) throw new CorpusError("corpus.json must be an object");
  if (!isNonEmpty(m.profile)) throw new CorpusError("corpus.json: profile must be a file path string");
  if (!isNonEmpty(m.positioningNotes))
    throw new CorpusError("corpus.json: positioningNotes must be a file path string");
  if (m.answerStyle !== undefined && !isNonEmpty(m.answerStyle))
    throw new CorpusError("corpus.json: answerStyle must be a file path string");
  if (m.documentsFrom !== undefined && !isNonEmpty(m.documentsFrom))
    throw new CorpusError("corpus.json: documentsFrom must be a file path string");
  validateDocuments(m.documents, "corpus.json");
  return m as Manifest;
}

function validateBotExport(m: unknown): { documents: Manifest["documents"]; rules: string } {
  if (!isObj(m)) throw new CorpusError("bot-export.json must be an object");
  if (!isNonEmpty(m.rules)) throw new CorpusError("bot-export.json: rules must be a file path string");
  validateDocuments(m.documents, "bot-export.json");
  return { documents: m.documents, rules: m.rules };
}

function validateProfile(p: unknown): Profile {
  if (!isObj(p)) throw new CorpusError("profile.json must be an object");
  for (const k of ["name", "headline", "about", "blurb"] as const) {
    if (!isStr(p[k])) throw new CorpusError(`profile.json: ${k} must be a string`);
  }
  for (const k of ["starterQuestions", "breakItQuestions"] as const) {
    if (!isStrArr(p[k])) throw new CorpusError(`profile.json: ${k} must be an array of strings`);
  }
  if (
    !Array.isArray(p.links) ||
    !p.links.every((l) => isObj(l) && isStr(l.label) && isStr(l.url))
  )
    throw new CorpusError("profile.json: links must be an array of {label, url}");
  if (p.photo !== undefined && !isNonEmpty(p.photo))
    throw new CorpusError("profile.json: photo must be a non-empty string");
  if (p.tagline !== undefined && !isNonEmpty(p.tagline))
    throw new CorpusError("profile.json: tagline must be a non-empty string");
  if (p.proofPoints !== undefined && !(Array.isArray(p.proofPoints) && p.proofPoints.length <= 3 && p.proofPoints.every(isNonEmpty)))
    throw new CorpusError("profile.json: proofPoints must be an array of up to 3 non-empty strings");
  if (p.builderNote !== undefined && !(Array.isArray(p.builderNote) && p.builderNote.every(isNonEmpty)))
    throw new CorpusError("profile.json: builderNote must be an array of non-empty strings");
  // Return only the known fields so stray keys in profile.json never reach the client.
  return {
    name: p.name as string,
    headline: p.headline as string,
    about: p.about as string,
    links: (p.links as { label: string; url: string }[]).map((l) => ({ label: l.label, url: l.url })),
    blurb: p.blurb as string,
    starterQuestions: p.starterQuestions as string[],
    breakItQuestions: p.breakItQuestions as string[],
    ...(p.photo !== undefined ? { photo: p.photo as string } : {}),
    ...(p.tagline !== undefined ? { tagline: redactContacts(p.tagline as string) } : {}),
    ...(p.proofPoints !== undefined ? { proofPoints: (p.proofPoints as string[]).map(redactContacts) } : {}),
    ...(p.builderNote !== undefined ? { builderNote: (p.builderNote as string[]).map(redactContacts) } : {}),
  };
}

const PHOTO_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

/** Resolve the photo to a real path that must live inside the corpus dir. */
async function resolvePhoto(dir: string, photo: string): Promise<string> {
  const full = path.resolve(dir, photo);
  if (!PHOTO_EXTS.has(path.extname(full).toLowerCase()))
    throw new CorpusError("Corpus profile photo must be a .jpg, .jpeg, .png or .webp file", { detail: full });
  let realDir: string;
  let real: string;
  try {
    realDir = await realpath(dir);
    real = await realpath(full);
  } catch {
    throw new CorpusError("Corpus profile photo is missing or unreadable", { detail: full });
  }
  const rel = path.relative(realDir, real);
  if (rel === "" || rel.startsWith("..") || path.isAbsolute(rel))
    throw new CorpusError("Corpus profile photo must be inside the corpus folder", { detail: real });
  if (!PHOTO_EXTS.has(path.extname(real).toLowerCase()))
    throw new CorpusError("Corpus profile photo must be a .jpg, .jpeg, .png or .webp file", { detail: real });
  let isFile: boolean;
  try {
    isFile = (await stat(real)).isFile();
  } catch {
    throw new CorpusError("Corpus profile photo is missing or unreadable", { detail: real });
  }
  if (!isFile) throw new CorpusError("Corpus profile photo must be a regular file", { detail: real });
  return real;
}

export async function loadCorpus(dir: string): Promise<Corpus> {
  const manifest = validateManifest(
    parseJson(await readText(dir, "corpus.json", "manifest"), "manifest"),
  );
  const profile = validateProfile(
    parseJson(await readText(dir, manifest.profile, "profile"), "profile"),
  );
  const answerStyle = manifest.answerStyle !== undefined
    ? await readText(dir, manifest.answerStyle, "answer style")
    : DEFAULT_ANSWER_STYLE;
  const positioningNotes = redactContacts(
    await readText(dir, manifest.positioningNotes, "positioning notes"),
  );

  const documents: CorpusDocument[] = [];
  for (const entry of manifest.documents) {
    const raw = await readText(dir, entry.path, `document "${entry.title}"`, entry.title);
    documents.push({ title: entry.title, text: redactContacts(raw) });
  }
  let globalRules: string | undefined;
  if (manifest.documentsFrom !== undefined) {
    const exported = validateBotExport(
      parseJson(await readText(dir, manifest.documentsFrom, "documentsFrom"), "documentsFrom"),
    );
    const exportDir = path.dirname(path.resolve(dir, manifest.documentsFrom));
    globalRules = await readText(exportDir, exported.rules, "global rules");
    for (const entry of exported.documents) {
      const raw = await readText(exportDir, entry.path, `document "${entry.title}"`, entry.title);
      documents.push({ title: entry.title, text: redactContacts(raw) });
    }
  }
  const photoPath = profile.photo ? await resolvePhoto(dir, profile.photo) : undefined;
  let photoBytes: Buffer | null = null;
  if (photoPath) {
    try {
      photoBytes = await readFile(photoPath);
    } catch {
      throw new CorpusError("Corpus profile photo is missing or unreadable", { detail: photoPath });
    }
  }
  const content = { profile, answerStyle, positioningNotes, globalRules, documents };
  return { ...content, photoPath, version: corpusVersion(content, photoBytes) };
}
