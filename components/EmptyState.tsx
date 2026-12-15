"use client";

import { useState } from "react";
import Link from "next/link";
import { initials } from "@/lib/initials";
import styles from "./EmptyState.module.css";

type Props = { photoUrl?: string; name: string; blurb: string; tagline?: string; proofPoints?: string[] };

export function EmptyState({ photoUrl, name, blurb, tagline, proofPoints }: Props) {
  const [photoFailed, setPhotoFailed] = useState(false);
  return (
    <div className={styles.empty}>
      {photoUrl && !photoFailed ? (
        // Plain <img>: the source is a local API route, so next/image optimization adds nothing.
        // eslint-disable-next-line @next/next/no-img-element
        <img className={styles.photo} data-hero-photo="" src={photoUrl} alt={name} onError={() => setPhotoFailed(true)} />
      ) : (
        <div className={styles.photo} data-hero-photo="" aria-hidden="true">{initials(name)}</div>
      )}
      <p className={styles.name}>{name}</p>
      {tagline && <p className={styles.tagline}>{tagline}</p>}
      {!!proofPoints?.length && (
        <ul className={styles.proofPoints} role="list">
          {proofPoints.map((point, i) => (
            <li key={i}>{i > 0 && <span aria-hidden="true"> · </span>}{point}</li>
          ))}
        </ul>
      )}
      <p className={tagline ? styles.secondaryPitch : `${styles.tagline} ${styles.pitch}`}>{blurb}</p>
      <p className={styles.text}>
        Or you can <Link href="/how-it-works" className={styles.link}>see how this app works →</Link>
      </p>
    </div>
  );
}
