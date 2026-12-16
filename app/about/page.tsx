import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { loadProfileView } from "@/lib/profile-view";
import { ProfileCard } from "@/components/ProfileCard";
import { SidebarArticle } from "@/components/ChatApp";
import styles from "./page.module.css";

function BackToChat() {
  return <Link href="/" className={styles.back}>&larr; Back to the chat</Link>;
}

async function About() {
  await connection();
  const view = await loadProfileView();
  if (!view) {
    return (
      <main className={styles.page}>
        <BackToChat />
        <p className={styles.problem}>The profile could not be loaded. Check the server console for details.</p>
      </main>
    );
  }
  const { profile, photoUrl } = view;
  return (
    <SidebarArticle
      page="/about"
      candidateName={profile.name}
      photoUrl={photoUrl}
      starterQuestions={profile.starterQuestions}
      breakItQuestions={profile.breakItQuestions}
    >
      <div className={styles.page}>
        <BackToChat />
        <title>{`About ${profile.name}`}</title>
        {/* ProfileCard is a client component: pass only display fields to the browser. */}
        <ProfileCard profile={{ name: profile.name, headline: profile.headline, about: profile.about, links: profile.links, blurb: "", starterQuestions: [], breakItQuestions: [] }} photoUrl={photoUrl} />
      </div>
    </SidebarArticle>
  );
}

export default function AboutPage() {
  return (
    <Suspense fallback={
      <main className={styles.page}>
        <BackToChat />
        <p className={styles.problem}>Loading&hellip;</p>
      </main>
    }>
      <About />
    </Suspense>
  );
}
