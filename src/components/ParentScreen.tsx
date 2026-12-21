import { useEffect, useState } from "react";
import { activities } from "@/activities/registry";
import { MuteButton } from "@/components/MuteButton";
import { MAX_PINNED, formatDuration } from "@/lib/settings";
import { setMuted as setSoundMuted, unlockAudio } from "@/lib/sound";
import { useSettings } from "@/lib/useSettings";
import styles from "./components.module.css";

interface Props {
  onDone: () => void;
  onOpenActivity: (id: string) => void;
  onSetupTimer: () => void;
}

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

export function ParentScreen({ onDone, onOpenActivity, onSetupTimer }: Props) {
  const { settings, update } = useSettings();
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const pinned = settings.pinnedIds.filter((id) => activities.some((activity) => activity.id === id));

  useEffect(() => {
    setSoundMuted(settings.muted);
  }, [settings.muted]);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  const togglePin = (id: string) => {
    if (pinned.includes(id)) {
      const next = pinned.filter((pinnedId) => pinnedId !== id);
      if (next.length === 0) return;
      update({ pinnedIds: next });
      return;
    }
    if (pinned.length >= MAX_PINNED) return;
    update({ pinnedIds: [...pinned, id] });
  };

  const movePin = (id: string, direction: -1 | 1) => {
    const index = pinned.indexOf(id);
    const swap = index + direction;
    if (index < 0 || swap < 0 || swap >= pinned.length) return;
    const next = [...pinned];
    [next[index], next[swap]] = [next[swap], next[index]];
    update({ pinnedIds: next });
  };

  const enableBubbleExtras = async () => {
    unlockAudio();
    try {
      const motion = DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> };
      if (typeof motion.requestPermission === "function") {
        await motion.requestPermission();
      }
    } catch {
      // Motion stays off; tap to pop still works.
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
    } catch {
      // Microphone stays off; tap to pop still works.
    }
    update({ bubbleExtras: true });
  };

  return (
    <div className={`screen ${styles.parent}`}>
      <header className={`${styles.homeHeader} ${styles.parentHeader}`}>
        <div>
          <p className={styles.kicker}>Grown-up</p>
          <h1 className={styles.homeTitle}>Set up play</h1>
        </div>
        <button type="button" className={styles.doneChip} onClick={onDone}>
          Done
        </button>
      </header>

      <section className={styles.parentSection}>
        <div className={styles.parentRow}>
          <div>
            <h2 className={styles.parentHeading}>Sound</h2>
            <p className={styles.parentNote}>{settings.muted ? "Muted" : "Voice and sounds on"}</p>
          </div>
          <MuteButton
            muted={settings.muted}
            onToggle={() => {
              unlockAudio();
              update({ muted: !settings.muted });
            }}
          />
        </div>
      </section>

      <section className={styles.parentSection}>
        <h2 className={styles.parentHeading}>Start a game and hand over</h2>
        <p className={styles.parentNote}>The back button stays in the game. Hold to leave.</p>
        <div className={styles.parentList}>
          {activities.map((activity) => (
            <button
              key={activity.id}
              type="button"
              className={styles.parentGame}
              style={{ background: activity.color }}
              onClick={() => onOpenActivity(activity.id)}
            >
              <span className={styles.parentGameIcon}>{activity.icon}</span>
              <span>{activity.title}</span>
            </button>
          ))}
        </div>
      </section>

      <section className={styles.parentSection}>
        <h2 className={styles.parentHeading}>Play screen</h2>
        <p className={styles.parentNote}>
          Choose up to {MAX_PINNED} games. The order is the play order. Next on the play screen follows this list.
        </p>
        <div className={styles.pinList}>
          {activities.map((activity) => {
            const on = pinned.includes(activity.id);
            const order = pinned.indexOf(activity.id);
            return (
              <div key={activity.id} className={styles.pinRow}>
                <button
                  type="button"
                  className={`${styles.pinToggle} ${on ? styles.pinOn : ""}`}
                  onClick={() => togglePin(activity.id)}
                  aria-pressed={on}
                >
                  <span className={styles.parentGameIcon}>{activity.icon}</span>
                  <span>{activity.title}</span>
                  <span className={styles.pinState}>{on ? "On" : "Off"}</span>
                </button>
                {on && (
                  <div className={styles.pinMove}>
                    <button type="button" onClick={() => movePin(activity.id, -1)} disabled={order === 0} aria-label={`Move ${activity.title} earlier`}>
                      Up
                    </button>
                    <button
                      type="button"
                      onClick={() => movePin(activity.id, 1)}
                      disabled={order === pinned.length - 1}
                      aria-label={`Move ${activity.title} later`}
                    >
                      Down
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className={styles.parentSection}>
        <h2 className={styles.parentHeading}>Timer</h2>
        <p className={styles.parentNote}>
          Last time: {formatDuration(settings.lastDurationMs)}. The play screen starts from this.
        </p>
        <button type="button" className={styles.parentAction} onClick={onSetupTimer}>
          Set up the timer
        </button>
      </section>

      <section className={styles.parentSection}>
        <h2 className={styles.parentHeading}>Bubbles</h2>
        <p className={styles.parentNote}>Tapping always pops bubbles. Shake and blow can ask for motion and the microphone.</p>
        <button
          type="button"
          className={styles.parentAction}
          onClick={() => {
            if (settings.bubbleExtras) update({ bubbleExtras: false });
            else void enableBubbleExtras();
          }}
        >
          {settings.bubbleExtras ? "Shake and blow is on" : "Turn on shake and blow"}
        </button>
      </section>

      <section className={styles.parentSection}>
        <h2 className={styles.parentHeading}>Home screen</h2>
        <p className={styles.parentNote}>
          Add Toddler Time to the home screen so it opens full screen and keeps working offline after the first visit.
        </p>
        {installEvent && (
          <button
            type="button"
            className={styles.parentAction}
            onClick={() => {
              void installEvent.prompt();
              setInstallEvent(null);
            }}
          >
            Install
          </button>
        )}
      </section>
    </div>
  );
}
