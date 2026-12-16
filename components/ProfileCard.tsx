"use client";

import { useId, useState } from "react";
import type { Profile } from "@/lib/corpus";
import { initials } from "@/lib/initials";
import styles from "./ProfileCard.module.css";

function isSafeUrl(url: string): boolean {
  try {
    const { protocol } = new URL(url);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

export function ProfileCard({ profile, photoUrl }: { profile: Profile; photoUrl?: string }) {
  const [photoFailed, setPhotoFailed] = useState(false);
  const showPhoto = Boolean(photoUrl) && !photoFailed;
  const linksLabelId = useId();
  const [headline, ...domains] = profile.headline.split(" | ");
  return (
    <article className={styles.card}>
      <header className={styles.header}>
        {showPhoto ? (
          <div className={styles.avatar}>
            {/* Plain <img>: the source is a local API route, so next/image optimization adds nothing. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className={styles.photo} src={photoUrl} alt={profile.name} onError={() => setPhotoFailed(true)} />
          </div>
        ) : (
          <div className={styles.avatar} aria-hidden="true">{initials(profile.name)}</div>
        )}
        <div className={styles.identity}>
          <h1 className={styles.name}>{profile.name}</h1>
          <p className={styles.headline}>
            {domains.length > 0 ? (
              <>
                <span className={styles.headlineTitle}>{headline}</span>
                <span className={styles.headlineDetail}>{domains.join(" · ")}</span>
              </>
            ) : headline}
          </p>
        </div>
      </header>

      <h2 className={styles.label}>About</h2>
      <p className={styles.about}>{profile.about}</p>

      {profile.links.length > 0 && (
        <>
          <h2 className={styles.label} id={linksLabelId}>Links</h2>
          {/* role="list": Safari drops the list role when list-style is none. */}
          <ul className={styles.links} role="list" aria-labelledby={linksLabelId}>
            {profile.links.map((l) => (
              <li key={l.url}>
                {isSafeUrl(l.url) ? (
                  <a className={styles.pill} href={l.url} target="_blank" rel="noopener noreferrer">{l.label}</a>
                ) : (
                  <span className={styles.pill}>{l.label}</span>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </article>
  );
}
