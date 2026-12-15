import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { HowItWorksArticle, HowItWorksContents, HowItWorksOpening, HowItWorksSummary } from "@/components/HowItWorksArticle";
import { howItWorksCopy, howItWorksMode, type HowItWorksCopy } from "@/lib/how-it-works-copy";
import { loadProfileView } from "@/lib/profile-view";
import { configuredApproach, configuredStrategy } from "@/lib/retrieval/load";
import styles from "./page.module.css";

export const metadata: Metadata = { title: "How AI-CV works" };

/** Reads the profile for the builder's note. A failed load shows the generic opening instead of breaking the page. */
async function Opening({ intro, summary, sections }: Pick<HowItWorksCopy, "intro" | "summary" | "sections">) {
  await connection();
  const view = await loadProfileView();
  // Pass only the display fields the note needs.
  return (
    <>
      <HowItWorksSummary items={summary(view?.profile.name)} />
      <HowItWorksContents sections={sections} />
      <HowItWorksOpening name={view?.profile.name} builderNote={view?.profile.builderNote} photoUrl={view?.photoUrl} intro={intro} />
    </>
  );
}

export default function HowItWorks() {
  const copy = howItWorksCopy(howItWorksMode(configuredApproach(), configuredStrategy()));
  return (
    <main className={styles.page}>
      <Link href="/" className={styles.back}>&larr; Back to the chat</Link>
      {/* Nothing shows in the opening's place while the profile loads, so the generic text never flashes before the note. */}
      <HowItWorksArticle copy={copy} opening={<Suspense fallback={<div className={styles.openingPending} />}><Opening intro={copy.intro} summary={copy.summary} sections={copy.sections} /></Suspense>} />
    </main>
  );
}
