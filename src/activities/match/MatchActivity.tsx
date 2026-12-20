import { useEffect, useState } from "react";
import { ActivityHeader } from "@/components/ActivityHeader";
import { speak, setMuted as setSoundMuted, playPop, unlockAudio } from "@/lib/sound";
import { useSettings } from "@/lib/useSettings";
import { useWakeLock } from "@/lib/useWakeLock";
import { VEHICLE_IDS, getBuiltinCharacter } from "../timer/characters";
import styles from "./match.module.css";

interface Props {
  onExit: () => void;
}

interface Card {
  key: string;
  id: string;
}

const BACKS = [
  { color: "#5aa8b8", ink: "#fff" },
  { color: "#e38aaa", ink: "#fff" },
  { color: "#f0c14a", ink: "#5b4238" },
  { color: "#7cbc78", ink: "#fff" },
  { color: "#e7a06a", ink: "#5b4238" },
  { color: "#8ea4d4", ink: "#fff" },
];

function shuffle<T>(items: T[]): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

function deal(): Card[] {
  const ids = shuffle([...VEHICLE_IDS]).slice(0, 3);
  return shuffle([...ids, ...ids]).map((id, i) => ({ key: `${id}-${i}-${Math.random().toString(36).slice(2, 6)}`, id }));
}

export function MatchActivity({ onExit }: Props) {
  const { settings, update } = useSettings();
  const [deck, setDeck] = useState<Card[]>(() => deal());
  const [flipped, setFlipped] = useState<string[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [lock, setLock] = useState(false);
  const [miss, setMiss] = useState(false);
  useWakeLock(true);

  useEffect(() => {
    setSoundMuted(settings.muted);
  }, [settings.muted]);

  const tap = (key: string, id: string) => {
    if (lock || flipped.includes(key) || matched.includes(id)) return;
    unlockAudio();
    playPop();
    speak(getBuiltinCharacter(id).name);
    const next = [...flipped, key];
    setFlipped(next);
    if (next.length < 2) return;
    const [a, b] = next;
    const idA = deck.find((c) => c.key === a)?.id;
    const idB = deck.find((c) => c.key === b)?.id;
    setLock(true);
    if (idA && idA === idB) {
      window.setTimeout(() => {
        setMatched((m) => [...m, idA]);
        setFlipped([]);
        setLock(false);
        speak("They match");
        if (matched.length + 1 === 3) {
          window.setTimeout(() => speak("All done"), 900);
          window.setTimeout(() => {
            setMatched([]);
            setFlipped([]);
            setDeck(deal());
          }, 2800);
        }
      }, 700);
    } else {
      setMiss(true);
      window.setTimeout(() => {
        setFlipped([]);
        setLock(false);
        setMiss(false);
      }, 1200);
    }
  };

  const done = matched.length === 3;

  return (
    <div className={`screen ${styles.screen}`}>
      <ActivityHeader
        title="Match"
        muted={settings.muted}
        onToggleMute={() => update({ muted: !settings.muted })}
        onBack={onExit}
        holdBack
      />
      <p className={styles.hint}>{done ? "All done." : "Find two the same."}</p>
      <div className={styles.foundRow} aria-hidden={matched.length === 0}>
        {matched.map((id) => (
          <span key={id} className={styles.foundChip}>
            {getBuiltinCharacter(id).render("party")}
          </span>
        ))}
      </div>
      <div className={styles.grid}>
        {deck.map((card, index) => {
          const open = flipped.includes(card.key) || matched.includes(card.id);
          const friend = getBuiltinCharacter(card.id);
          const isMatch = matched.includes(card.id);
          return (
            <button
              key={card.key}
              type="button"
              className={`${styles.card} ${open ? styles.open : ""} ${isMatch ? styles.matched : ""} ${
                miss && flipped.includes(card.key) ? styles.miss : ""
              }`}
              style={open ? undefined : { background: BACKS[index % BACKS.length].color }}
              onClick={() => tap(card.key, card.id)}
              aria-label={open ? friend.name : "Hidden card"}
            >
              {open ? (
                <>
                  <span className={styles.face}>{friend.render(isMatch ? "party" : "happy")}</span>
                  <span className={styles.name}>{friend.name}</span>
                </>
              ) : (
                <span className={styles.back} style={{ color: BACKS[index % BACKS.length].ink }}>
                  ?
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
