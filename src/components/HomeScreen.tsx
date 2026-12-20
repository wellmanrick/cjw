import { useEffect } from "react";
import { ACTIVITY_GROUPS, activities } from "@/activities/registry";
import { MuteButton } from "@/components/MuteButton";
import { setMuted as setSoundMuted, unlockAudio } from "@/lib/sound";
import { useSettings } from "@/lib/useSettings";
import styles from "./components.module.css";

interface Props {
  onOpenActivity: (id: string) => void;
}

export function HomeScreen({ onOpenActivity }: Props) {
  const { settings, update } = useSettings();
  const featured = activities.find((activity) => activity.id === "trucks");

  useEffect(() => {
    setSoundMuted(settings.muted);
  }, [settings.muted]);

  return (
    <div className={`screen ${styles.home}`}>
      <header className={styles.homeHeader}>
        <div>
          <p className={styles.kicker}>Toddler Time</p>
          <h1 className={styles.homeTitle}>Let's play</h1>
        </div>
        <MuteButton
          muted={settings.muted}
          onToggle={() => {
            unlockAudio();
            update({ muted: !settings.muted });
          }}
        />
      </header>

      {featured && (
        <button
          type="button"
          className={`${styles.activityTile} ${styles.featuredTile}`}
          style={{ background: featured.color }}
          onClick={() => onOpenActivity(featured.id)}
        >
          <span className={styles.activityIcon}>{featured.icon}</span>
          <span className={styles.featuredCopy}>
            <span className={styles.activityName}>{featured.title}</span>
            <span className={styles.featuredHint}>Tap a truck and watch it work</span>
          </span>
        </button>
      )}

      {ACTIVITY_GROUPS.map((group) => {
        const items = activities.filter((activity) => activity.group === group.id && activity.id !== "trucks");
        if (items.length === 0) return null;
        return (
          <section key={group.id} className={styles.homeSection}>
            <h2 className={styles.sectionTitle}>{group.title}</h2>
            <div className={styles.activityGrid}>
              {items.map((activity) => (
                <button
                  key={activity.id}
                  type="button"
                  className={styles.activityTile}
                  style={{ background: activity.color }}
                  onClick={() => onOpenActivity(activity.id)}
                >
                  <span className={styles.activityIcon}>{activity.icon}</span>
                  <span className={styles.activityName}>{activity.title}</span>
                </button>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
