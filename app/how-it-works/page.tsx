import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { SidebarArticle } from "@/components/ChatApp";
import { HowItWorksArticle, HowItWorksContents, HowItWorksOpening, HowItWorksSummary } from "@/components/HowItWorksArticle";
import { howItWorksCopy, howItWorksMode, type HowItWorksCopy } from "@/lib/how-it-works-copy";
import { questionLogEnabled } from "@/lib/question-log";
import { loadProfileView } from "@/lib/profile-view";
import { configuredApproach, configuredStrategy } from "@/lib/retrieval/load";
import styles from "./page.module.css";

export const metadata: Metadata = { title: "How AI-CV works" };

async function ArticlePage({ copy }: { copy: HowItWorksCopy }) {
  await connection();
  const view = await loadProfileView();
  const opening = (
    <>
      <HowItWorksSummary items={copy.summary(view?.profile.name)} />
      <HowItWorksContents sections={copy.sections} />
      <HowItWorksOpening name={view?.profile.name} builderNote={view?.profile.builderNote} photoUrl={view?.photoUrl} intro={copy.intro} />
    </>
  );
  const article = <Article copy={copy} opening={opening} />;
  if (!view) return <main>{article}</main>;

  const { profile, photoUrl } = view;
  return (
    <SidebarArticle
      page="/how-it-works"
      candidateName={profile.name}
      photoUrl={photoUrl}
      starterQuestions={profile.starterQuestions}
      breakItQuestions={profile.breakItQuestions}
    >
      {article}
    </SidebarArticle>
  );
}

function Article(props: { copy: HowItWorksCopy; opening: React.ReactNode }) {
  return (
    <div className={styles.page}>
      <Link href="/" className={styles.back}>&larr; Back to the chat</Link>
      <HowItWorksArticle {...props} />
    </div>
  );
}

export default function HowItWorks() {
  const copy = howItWorksCopy(howItWorksMode(configuredApproach(), configuredStrategy()), { questionLogEnabled: questionLogEnabled() });
  return (
    <Suspense fallback={<main><Article copy={copy} opening={<div className={styles.openingPending} />} /></main>}>
      <ArticlePage copy={copy} />
    </Suspense>
  );
}
