import { useEffect, useState } from "react";
import { ActivityHeader } from "@/components/ActivityHeader";
import { speak, playPeek, setMuted as setSoundMuted, unlockAudio } from "@/lib/sound";
import { useSettings } from "@/lib/useSettings";
import { useWakeLock } from "@/lib/useWakeLock";
import { getBuiltinCharacter } from "../timer/characters";
import styles from "./find.module.css";

interface Props {
  onExit: () => void;
}

type Round =
  | { kind: "hide"; target: string; prompt: string }
  | { kind: "scene"; target: string; prompt: string; decoys: string[] };

const ROUNDS: Round[] = [
  { kind: "hide", target: "builtin:trash", prompt: "Where is the trash truck?" },
  { kind: "hide", target: "builtin:digger", prompt: "Where is the digger?" },
  {
    kind: "scene",
    target: "builtin:plane",
    prompt: "Where is the airplane?",
    decoys: ["builtin:bunny", "builtin:bus", "builtin:digger"],
  },
  {
    kind: "scene",
    target: "builtin:bus",
    prompt: "Where is the school bus?",
    decoys: ["builtin:trash", "builtin:plane", "builtin:dozer"],
  },
];

const HILLS = [
  { color: "#79c270", tall: "tall" },
  { color: "#8bd3dd", tall: "mid" },
  { color: "#ffd166", tall: "short" },
] as const;

function randomSpot() {
  return Math.floor(Math.random() * 3);
}

function FindRound({ round, onFound }: { round: Round; onFound: () => void }) {
  const [hideAt] = useState(randomSpot);
  const [found, setFound] = useState(false);
  const [hint, setHint] = useState(false);
  const [wiggle, setWiggle] = useState<number | null>(null);

  useEffect(() => {
    unlockAudio();
    const t = window.setTimeout(() => speak(round.prompt), 250);
    return () => window.clearTimeout(t);
  }, [round.prompt]);

  const win = () => {
    if (found) return;
    setFound(true);
    setHint(false);
    playPeek();
    speak("You found it");
    speak(getBuiltinCharacter(round.target).name, false);
    window.setTimeout(onFound, 2400);
  };

  const miss = (n: number) => {
    if (found) return;
    setWiggle(n);
    setHint(true);
    window.setTimeout(() => setWiggle(null), 420);
  };

  return (
    <>
      <p className={styles.hint}>{found ? "You found it." : round.prompt}</p>

      {round.kind === "hide" && (
        <div className={styles.yard}>
          <div className={styles.sky} aria-hidden />
          <div className={styles.sun} aria-hidden />
          <span className={`${styles.cloud} ${styles.cloudLeft}`} aria-hidden />
          <span className={`${styles.cloud} ${styles.cloudRight}`} aria-hidden />
          <div className={styles.hills}>
            {HILLS.map((hill, i) => {
              const hiddenHere = i === hideAt;
              const showFriend = hiddenHere && (found || hint);
              return (
                <button
                  key={hill.color}
                  type="button"
                  className={`${styles.hill} ${styles[hill.tall]} ${wiggle === i ? styles.wiggle : ""} ${
                    hint && hiddenHere && !found ? styles.hintHill : ""
                  }`}
                  style={{ background: hill.color }}
                  onClick={() => (hiddenHere ? win() : miss(i))}
                  aria-label={hiddenHere && found ? "Found" : "Look here"}
                >
                  {showFriend && (
                    <span className={`${styles.friend} ${found ? styles.friendFound : styles.friendPeek}`}>
                      {getBuiltinCharacter(round.target).render(found ? "party" : "happy")}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {round.kind === "scene" && (
        <div className={styles.scene}>
          <span className={styles.sceneSky} aria-hidden />
          <span className={styles.sceneGrass} aria-hidden />
          <span className={`${styles.prop} ${styles.sunProp}`} aria-hidden />
          <span className={`${styles.cloud} ${styles.sceneCloud}`} aria-hidden />
          <button
            type="button"
            className={`${styles.tree} ${wiggle === 9 ? styles.wiggle : ""}`}
            onClick={() => miss(9)}
            aria-label="Tree"
          >
            <svg viewBox="0 0 80 120" width="100%" height="100%" aria-hidden>
              <rect x="32" y="68" width="16" height="48" rx="4" fill="#a56b3c" stroke="#5b4238" strokeWidth="3" />
              <circle cx="28" cy="52" r="22" fill="#5eaa62" stroke="#5b4238" strokeWidth="3" />
              <circle cx="54" cy="50" r="20" fill="#79c270" stroke="#5b4238" strokeWidth="3" />
              <circle cx="40" cy="32" r="22" fill="#8fd07a" stroke="#5b4238" strokeWidth="3" />
              <circle cx="34" cy="28" r="5" fill="#fff" opacity="0.35" />
            </svg>
          </button>
          <span className={styles.bush} aria-hidden>
            <span />
            <span />
          </span>
          {round.decoys.map((id, i) => (
            <button
              key={id}
              type="button"
              className={`${styles.decoy} ${id === "builtin:plane" ? styles.inSky : styles[`d${i}` as "d0" | "d1" | "d2"]} ${wiggle === i ? styles.wiggle : ""}`}
              onClick={() => miss(i)}
              aria-label={getBuiltinCharacter(id).name}
            >
              {getBuiltinCharacter(id).render("happy")}
            </button>
          ))}
          <button
            type="button"
            className={`${styles.target} ${round.target === "builtin:plane" ? styles.targetSky : styles.targetGround} ${found ? styles.found : ""} ${hint && !found ? styles.hintTarget : ""}`}
            onClick={win}
            aria-label={getBuiltinCharacter(round.target).name}
          >
            {getBuiltinCharacter(round.target).render(found ? "party" : "happy")}
          </button>
        </div>
      )}
    </>
  );
}

export function FindActivity({ onExit }: Props) {
  const { settings, update } = useSettings();
  const [index, setIndex] = useState(0);
  useWakeLock(true);
  const round = ROUNDS[index % ROUNDS.length];

  useEffect(() => {
    setSoundMuted(settings.muted);
  }, [settings.muted]);

  return (
    <div className={`screen ${styles.screen}`}>
      <ActivityHeader
        title="Find"
        muted={settings.muted}
        onToggleMute={() => update({ muted: !settings.muted })}
        onBack={onExit}
        holdBack
      />
      <FindRound key={index} round={round} onFound={() => setIndex((i) => i + 1)} />
    </div>
  );
}
