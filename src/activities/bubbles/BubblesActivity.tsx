import { useEffect, useRef, useState } from "react";
import { ActivityHeader } from "@/components/ActivityHeader";
import { playPop, setMuted as setSoundMuted, unlockAudio } from "@/lib/sound";
import { useSettings } from "@/lib/useSettings";
import { useWakeLock } from "@/lib/useWakeLock";
import styles from "./bubbles.module.css";

interface Props {
  onExit: () => void;
}

interface Bubble {
  id: number;
  x: number;
  y: number;
  r: number;
  vy: number;
  wobble: number;
  color: string;
}

const COLORS = ["#5ec4d4", "#f582ae", "#f0c14a", "#6fbf73", "#7eb6e8", "#f0a0b8"];
const MAX_BUBBLES = 16;

function spawn(id: number, y?: number): Bubble {
  return {
    id,
    x: 8 + Math.random() * 84,
    y: y ?? 108 + Math.random() * 16,
    r: 58 + Math.random() * 34,
    vy: 0.12 + Math.random() * 0.22,
    wobble: Math.random() * Math.PI * 2,
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
  };
}

const STARTER: Bubble[] = [
  { id: 1, x: 24, y: 68, r: 86, vy: 0.1, wobble: 0.2, color: COLORS[0] },
  { id: 2, x: 52, y: 40, r: 72, vy: 0.12, wobble: 1.1, color: COLORS[1] },
  { id: 3, x: 76, y: 70, r: 78, vy: 0.09, wobble: 2.0, color: COLORS[2] },
  { id: 4, x: 32, y: 86, r: 64, vy: 0.13, wobble: 0.7, color: COLORS[3] },
  { id: 5, x: 68, y: 22, r: 70, vy: 0.11, wobble: 1.6, color: COLORS[4] },
  { id: 6, x: 16, y: 36, r: 60, vy: 0.1, wobble: 2.4, color: COLORS[5] },
  { id: 7, x: 84, y: 44, r: 66, vy: 0.12, wobble: 0.9, color: COLORS[0] },
  { id: 8, x: 46, y: 78, r: 58, vy: 0.11, wobble: 1.8, color: COLORS[2] },
  { id: 9, x: 60, y: 58, r: 62, vy: 0.1, wobble: 0.4, color: COLORS[4] },
];

export function BubblesActivity({ onExit }: Props) {
  const { settings, update } = useSettings();
  const [bubbles, setBubbles] = useState<Bubble[]>(STARTER);
  const [windy, setWindy] = useState(false);
  const nextId = useRef(STARTER.length + 1);
  const popping = useRef(new Set<number>());
  const armed = useRef(false);
  useWakeLock(true);

  useEffect(() => {
    setSoundMuted(settings.muted);
  }, [settings.muted]);

  const addBubbles = (n: number) => {
    setBubbles((prev) => {
      const next = [...prev];
      const count = Math.min(n, MAX_BUBBLES - next.length);
      for (let i = 0; i < count; i++) next.push(spawn(nextId.current++));
      return next;
    });
  };

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 16.67);
      last = now;
      setBubbles((prev) => {
        const next = prev
          .map((b) => ({
            ...b,
            y: b.y - b.vy * dt * 1.6,
            wobble: b.wobble + 0.04 * dt,
            x: Math.min(92, Math.max(8, b.x + Math.sin(b.wobble) * 0.12)),
          }))
          .filter((b) => b.y > -15 && !popping.current.has(b.id));
        if (next.length < 8 && Math.random() < 0.05) {
          next.push(spawn(nextId.current++));
        }
        return next;
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    let motionOn = false;
    let lastShake = 0;
    let lastBlow = 0;
    let raf = 0;
    let stream: MediaStream | null = null;
    let audioCtx: AudioContext | null = null;
    let analyser: AnalyserNode | null = null;
    let source: MediaStreamAudioSourceNode | null = null;
    let baseline = 0.04;
    let samples = 0;
    const data = new Uint8Array(1024);

    const onMotion = (e: DeviceMotionEvent) => {
      const a = e.acceleration;
      const g = e.accelerationIncludingGravity;
      let mag = 0;
      if (a && (a.x != null || a.y != null || a.z != null)) {
        mag = Math.hypot(a.x ?? 0, a.y ?? 0, a.z ?? 0);
      } else if (g) {
        mag = Math.abs(Math.hypot(g.x ?? 0, g.y ?? 0, g.z ?? 0) - 9.8);
      }
      const now = performance.now();
      if (mag > 11 && now - lastShake > 380) {
        lastShake = now;
        addBubbles(4 + Math.floor(Math.min(4, mag / 8)));
      }
    };

    const listenBlow = () => {
      if (!analyser) return;
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        const n = (data[i] - 128) / 128;
        sum += n * n;
      }
      const rms = Math.sqrt(sum / data.length);
      samples += 1;
      if (samples < 12) {
        baseline = Math.max(baseline, rms);
      } else {
        baseline = baseline * 0.97 + rms * 0.03;
      }
      const floor = Math.max(0.055, baseline * 2.6);
      const now = performance.now();
      if (rms > floor && now - lastBlow > 180) {
        lastBlow = now;
        addBubbles(rms > floor * 1.6 ? 3 : 2);
        setWindy(true);
        window.setTimeout(() => setWindy(false), 280);
      }
      raf = requestAnimationFrame(listenBlow);
    };

    const arm = () => {
      if (armed.current) return;
      armed.current = true;
      unlockAudio();
      window.addEventListener("devicemotion", onMotion);
      motionOn = true;

      void (async () => {
        try {
          const DEM = DeviceMotionEvent as unknown as {
            requestPermission?: () => Promise<string>;
          };
          if (typeof DEM.requestPermission === "function") {
            await Promise.race([
              DEM.requestPermission(),
              new Promise<string>((resolve) => window.setTimeout(() => resolve("timeout"), 1200)),
            ]);
          }
        } catch {
          /* motion denied */
        }

        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: false,
              noiseSuppression: false,
              autoGainControl: false,
            },
          });
          audioCtx = new AudioContext();
          if (audioCtx.state === "suspended") await audioCtx.resume();
          analyser = audioCtx.createAnalyser();
          analyser.fftSize = 2048;
          analyser.smoothingTimeConstant = 0.35;
          source = audioCtx.createMediaStreamSource(stream);
          source.connect(analyser);
          raf = requestAnimationFrame(listenBlow);
        } catch {
          /* mic denied — shake + tap still work */
        }
      })();
    };

    const onFirst = () => arm();
    document.addEventListener("pointerdown", onFirst, { passive: true });

    return () => {
      document.removeEventListener("pointerdown", onFirst);
      if (motionOn) window.removeEventListener("devicemotion", onMotion);
      cancelAnimationFrame(raf);
      source?.disconnect();
      stream?.getTracks().forEach((t) => t.stop());
      void audioCtx?.close();
    };
  }, []);

  const pop = (id: number) => {
    unlockAudio();
    playPop();
    popping.current.add(id);
    setBubbles((prev) => {
      const kept = prev.filter((b) => b.id !== id);
      if (kept.length < MAX_BUBBLES) kept.push(spawn(nextId.current++));
      return kept;
    });
    window.setTimeout(() => popping.current.delete(id), 300);
  };

  return (
    <div className={`screen ${styles.screen}`}>
      <ActivityHeader
        title="Bubbles"
        muted={settings.muted}
        onToggleMute={() => update({ muted: !settings.muted })}
        onBack={onExit}
        holdBack
      />
      <p className={styles.hint}>Tap a bubble to pop it</p>
      <div className={`${styles.pond} ${windy ? styles.windy : ""}`} aria-label="Bubble pond">
        {bubbles.map((b) => (
          <button
            key={b.id}
            type="button"
            className={styles.bubble}
            style={{
              left: `${b.x}%`,
              top: `${b.y}%`,
              width: b.r,
              height: b.r,
              background: b.color,
              marginLeft: -b.r / 2,
              marginTop: -b.r / 2,
            }}
            onPointerDown={(e) => {
              e.preventDefault();
              pop(b.id);
            }}
            aria-label="Pop bubble"
          />
        ))}
      </div>
    </div>
  );
}
