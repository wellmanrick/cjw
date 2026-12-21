import { useEffect } from "react";
import { activities } from "@/activities/registry";
import { HoldButton } from "@/components/HoldButton";
import { setMuted as setSoundMuted } from "@/lib/sound";
import { useSettings } from "@/lib/useSettings";
import styles from "./components.module.css";

interface Props {
  onOpenActivity: (id: string) => void;
  onOpenParent: () => void;
}

export function HomeScreen({ onOpenActivity, onOpenParent }: Props) {
  const { settings } = useSettings();
  const pinned = settings.pinnedIds
    .map((id) => activities.find((activity) => activity.id === id))
    .filter((activity) => activity != null);
  const shown = pinned.length > 0 ? pinned : activities.filter((activity) => activity.id === "trucks");

  const lastIndex = shown.findIndex((activity) => activity.id === settings.lastActivityId);
  const next = shown[(lastIndex + 1) % shown.length] ?? shown[0];
  const rest = shown.filter((activity) => activity.id !== next.id);

  useEffect(() => {
    setSoundMuted(settings.muted);
  }, [settings.muted]);

  return (
    <div className={`screen ${styles.home}`}>
      <header className={styles.homeHeader}>
        <div>
          <p className={styles.kicker}>Toddler Time</p>
          <h1 className={styles.homeTitle}>Tap to play</h1>
        </div>
        <HoldButton onHoldComplete={onOpenParent}>Grown-up</HoldButton>
      </header>

      <button
        type="button"
        className={`${styles.activityTile} ${styles.featuredTile}`}
        style={{ background: next.color }}
        onClick={() => onOpenActivity(next.id)}
      >
        <span className={styles.activityIcon}>{next.icon}</span>
        <span className={styles.featuredCopy}>
          <span className={styles.featuredHint}>Next</span>
          <span className={styles.activityName}>{next.title}</span>
        </span>
      </button>

      <div className={styles.activityGrid}>
        {rest.map((activity) => (
          <button
            key={activity.id}
            type="button"
            className={`${styles.activityTile} ${rest.length % 2 === 1 && activity.id === rest[rest.length - 1].id ? styles.wideTile : ""}`}
            style={{ background: activity.color }}
            onClick={() => onOpenActivity(activity.id)}
          >
            <span className={styles.activityIcon}>{activity.icon}</span>
            <span className={styles.activityName}>{activity.title}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
