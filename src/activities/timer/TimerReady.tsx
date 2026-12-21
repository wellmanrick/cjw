import { ActivityHeader } from "@/components/ActivityHeader";
import { formatDuration } from "@/lib/settings";
import { CharacterDisplay } from "./CharacterDisplay";
import { getBuiltinCharacter } from "./characters";
import styles from "./timer.module.css";

interface Props {
  characterId: string;
  durationMs: number;
  muted: boolean;
  onToggleMute: () => void;
  onStart: () => void;
  onBack: () => void;
}

export function TimerReady({ characterId, durationMs, muted, onToggleMute, onStart, onBack }: Props) {
  const surprise = characterId === "surprise";
  const name = surprise ? "Surprise" : characterId.startsWith("photo:") ? "Photo" : getBuiltinCharacter(characterId).name;

  return (
    <div className={`screen ${styles.setupScreen}`}>
      <ActivityHeader title="Timer" muted={muted} onToggleMute={onToggleMute} onBack={onBack} holdBack />
      <div className={styles.readyFriend}>
        {surprise ? <span className={styles.readySurprise}>?</span> : <CharacterDisplay characterId={characterId} mood="happy" />}
      </div>
      <p className={styles.readyName}>{name}</p>
      <p className={styles.readyTime}>{formatDuration(durationMs)}</p>
      <button type="button" className={styles.startButton} disabled={durationMs === 0} onClick={onStart}>
        Start
      </button>
    </div>
  );
}
