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
  { color: "#6fbf73", shade: "#4e9a58", tall: "tall" },
  { color: "#7ec8d4", shade: "#4ea4b4", tall: "mid" },
  { color: "#f0c14d", shade: "#d4a033", tall: "short" },
] as const;

function HillArt({ color, shade }: { color: string; shade: string }) {
  return (
    <svg className={styles.hillArt} viewBox="0 0 120 100" preserveAspectRatio="none" aria-hidden>
      <path d="M 0 100 C 2 46 22 12 60 10 C 98 12 118 46 120 100 Z" fill={color} stroke="#5b4238" strokeWidth="3.2" strokeLinejoin="round" />
      <path d="M 18 78 Q 28 42 60 28 Q 78 40 86 62" fill="none" stroke={shade} strokeWidth="5" strokeLinecap="round" opacity="0.45" />
      <path d="M 34 36 Q 52 18 78 34" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.35" />
    </svg>
  );
}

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
                  onClick={() => (hiddenHere ? win() : miss(i))}
                  aria-label={hiddenHere && found ? "Found" : "Look here"}
                >
                  <HillArt color={hill.color} shade={hill.shade} />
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
          <svg className={styles.sceneArt} viewBox="0 0 320 420" preserveAspectRatio="none" aria-hidden>
            <rect width="320" height="420" fill="#c5e8f6" />
            <path d="M 0 250 Q 70 210 140 246 Q 220 200 320 248 L 320 420 L 0 420 Z" fill="#9ccc6e" stroke="#5b4238" strokeWidth="3" />
            <path d="M 0 286 Q 90 258 180 292 Q 250 270 320 296 L 320 420 L 0 420 Z" fill="#86bf62" />
          </svg>
          <span className={`${styles.prop} ${styles.sunProp}`} aria-hidden />
          <span className={`${styles.cloud} ${styles.sceneCloud}`} aria-hidden />
          <button
            type="button"
            className={`${styles.tree} ${wiggle === 9 ? styles.wiggle : ""}`}
            onClick={() => miss(9)}
            aria-label="Tree"
          >
            <svg viewBox="0 0 90 130" width="100%" height="100%" aria-hidden>
              <path d="M 38 74 h 14 v 50 h -14 z" fill="#a56b3c" stroke="#5b4238" strokeWidth="3" strokeLinejoin="round" />
              <circle cx="30" cy="62" r="24" fill="#4e9a58" stroke="#5b4238" strokeWidth="3" />
              <circle cx="60" cy="58" r="22" fill="#6fbf73" stroke="#5b4238" strokeWidth="3" />
              <circle cx="44" cy="36" r="26" fill="#8fd07a" stroke="#5b4238" strokeWidth="3" />
              <circle cx="36" cy="30" r="6" fill="#fff" opacity="0.4" />
              <circle cx="28" cy="58" r="3.2" fill="#e4574d" stroke="#5b4238" strokeWidth="1.4" />
              <circle cx="58" cy="52" r="3.2" fill="#f0c14d" stroke="#5b4238" strokeWidth="1.4" />
            </svg>
          </button>
          <span className={styles.bush} aria-hidden>
            <span />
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
