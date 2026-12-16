import { Suspense } from "react";
import { connection } from "next/server";
import { headers } from "next/headers";
import { INVITE_HEADER, inviteLinkedInUrl } from "@/lib/invite";
import { loadProfileView } from "@/lib/profile-view";
import { ChatApp } from "@/components/ChatApp";
import styles from "./page.module.css";

async function Profile() {
  await connection();
  const view = await loadProfileView();
  if (!view) {
    return <main className={styles.page}><p className={styles.problem}>The profile could not be loaded. Check the server console for details.</p></main>;
  }
  const { profile, photoUrl } = view;
  const preview = (await headers()).get(INVITE_HEADER) === "none";
  return (
    <>
      <title>{`Ask about ${profile.name}`}</title>
      <ChatApp
        starterQuestions={profile.starterQuestions}
        breakItQuestions={profile.breakItQuestions}
        candidateName={profile.name}
        photoUrl={photoUrl}
        blurb={profile.blurb}
        tagline={profile.tagline}
        proofPoints={profile.proofPoints}
        preview={preview}
        linkedinUrl={preview ? inviteLinkedInUrl(profile.links) : undefined}
      />
    </>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<main className={styles.page}><p className={styles.problem}>Loading&hellip;</p></main>}>
      <Profile />
    </Suspense>
  );
}
