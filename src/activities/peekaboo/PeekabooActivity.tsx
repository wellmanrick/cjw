import { useEffect, useState } from "react";
import { ActivityHeader } from "@/components/ActivityHeader";
import { playPeek, setMuted as setSoundMuted, speak, unlockAudio } from "@/lib/sound";
import { useSettings } from "@/lib/useSettings";
import { useWakeLock } from "@/lib/useWakeLock";
import { builtinCharacters } from "../timer/characters";
import styles from "./peekaboo.module.css";

interface Props {
  onExit: () => void;
}

const DOORS = [
  { id: "a", color: "#f582ae" },
  { id: "b", color: "#8bd3dd" },
  { id: "c", color: "#ffd166" },
  { id: "d", color: "#79c270" },
];

const PEEK_FRIENDS = builtinCharacters.filter((c) =>
  [
    "builtin:trash",
    "builtin:digger",
    "builtin:plane",
    "builtin:dozer",
    "builtin:bunny",
    "builtin:dump",
    "builtin:bus",
  ].includes(c.id),
);

function randomFriend(except?: string) {
  const pool = PEEK_FRIENDS.filter((c) => c.id !== except);
  return pool[Math.floor(Math.random() * pool.length)] ?? PEEK_FRIENDS[0];
}

export function PeekabooActivity({ onExit }: Props) {
  const { settings, update } = useSettings();
  const [openId, setOpenId] = useState<string | null>(null);
  const [friendByDoor, setFriendByDoor] = useState(() =>
    Object.fromEntries(DOORS.map((d, i) => [d.id, PEEK_FRIENDS[i % PEEK_FRIENDS.length]])),
  );
  useWakeLock(true);

  useEffect(() => {
    setSoundMuted(settings.muted);
  }, [settings.muted]);

  useEffect(() => {
    if (!openId) return;
    const t = window.setTimeout(() => setOpenId(null), 2200);
    return () => window.clearTimeout(t);
  }, [openId]);

  const openDoor = (id: string) => {
    if (openId) return;
    unlockAudio();
    const friend = friendByDoor[id];
    playPeek();
    speak("Peek a boo");
    speak(friend.name, false);
    setOpenId(id);
    window.setTimeout(() => {
      setFriendByDoor((prev) => ({ ...prev, [id]: randomFriend(friend.id) }));
    }, 2300);
  };

  return (
    <div className={`screen ${styles.screen}`}>
      <ActivityHeader
        title="Peekaboo"
        muted={settings.muted}
        onToggleMute={() => update({ muted: !settings.muted })}
        onBack={onExit}
        holdBack
      />
      <p className={styles.hint}>{openId ? friendByDoor[openId].name : "Tap a door"}</p>
      <div className={styles.grid}>
        {DOORS.map((door) => {
          const open = openId === door.id;
          const friend = friendByDoor[door.id];
          return (
            <button
              key={door.id}
              type="button"
              className={`${styles.door} ${open ? styles.doorOpen : ""}`}
              style={{ ["--door-color" as string]: door.color }}
              onClick={() => openDoor(door.id)}
              aria-label={open ? friend.name : "Closed door"}
            >
              <span className={styles.inside} aria-hidden>
                <span className={styles.insideSky} />
                <span className={styles.insideGrass} />
              </span>
              <span className={styles.friend}>{friend.render(open ? "party" : "happy")}</span>
              <span className={styles.panel} aria-hidden>
                <svg className={styles.doorArt} viewBox="0 0 100 160" preserveAspectRatio="none">
                  <rect width="100" height="160" fill={door.color} />
                  <rect x="6" y="6" width="88" height="148" rx="8" fill="none" stroke="#5b4238" strokeWidth="3" />
                  <path d="M 28 18 h 44 a 10 10 0 0 1 10 10 v 28 H 18 V 28 a 10 10 0 0 1 10 -10 z" fill="#dff4fb" stroke="#5b4238" strokeWidth="3" />
                  <path d="M 34 24 q 10 -8 22 -2" stroke="#fff" strokeWidth="3" fill="none" opacity="0.7" />
                  <rect x="16" y="68" width="68" height="76" rx="8" fill="none" stroke="#5b4238" strokeWidth="3" opacity="0.45" />
                  <circle cx="78" cy="86" r="7" fill="#fff8e8" stroke="#5b4238" strokeWidth="3" />
                </svg>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
