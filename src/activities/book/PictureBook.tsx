import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ActivityHeader } from "@/components/ActivityHeader";
import { speak, setMuted as setSoundMuted, unlockAudio } from "@/lib/sound";
import { asset } from "@/lib/asset";
import { useSettings } from "@/lib/useSettings";
import { useWakeLock } from "@/lib/useWakeLock";
import styles from "./book.module.css";

export type SpritePosition = {
  col: number;
  row: number;
  cols: number;
  rows: number;
  cellWidth: number;
  cellHeight: number;
};

export type BookPage = {
  src: string;
  line: string;
  pos: string;
  sprite?: SpritePosition;
};

interface Props {
  title: string;
  pages: readonly BookPage[];
  onExit: () => void;
}

function resolveBookAsset(src: string) {
  if (/^(?:data:|blob:|https?:\/\/)/.test(src)) return src;
  return asset(src);
}

export function PictureBook({ title, pages, onExit }: Props) {
  const { settings, update } = useSettings();
  const [page, setPage] = useState(0);
  const swipeX = useRef<number | null>(null);
  const swiped = useRef(false);
  useWakeLock(true);
  const current = pages[page];
  const currentSrc = resolveBookAsset(current.src);

  useEffect(() => {
    setSoundMuted(settings.muted);
  }, [settings.muted]);

  useEffect(() => {
    unlockAudio();
    const t = window.setTimeout(() => speak(current.line), 280);
    const next = pages[(page + 1) % pages.length];
    const prev = pages[(page - 1 + pages.length) % pages.length];

    for (const neighbor of [next, prev]) {
      const src = resolveBookAsset(neighbor.src);
      if (src === currentSrc) continue;
      const img = new Image();
      img.src = src;
    }

    return () => window.clearTimeout(t);
  }, [page, current.line, currentSrc, pages]);

  const go = (dir: 1 | -1) => {
    unlockAudio();
    setPage((p) => Math.min(pages.length - 1, Math.max(0, p + dir)));
  };

  const turnFromTap = (dir: 1 | -1) => {
    if (swiped.current) {
      swiped.current = false;
      return;
    }
    go(dir);
  };

  const atStart = page === 0;
  const atEnd = page === pages.length - 1;

  return (
    <div className={`screen ${styles.screen}`}>
      <ActivityHeader
        title={title}
        muted={settings.muted}
        onToggleMute={() => update({ muted: !settings.muted })}
        onBack={onExit}
        holdBack
      />
      <div className={styles.page}>
        <div
          className={styles.frame}
          onPointerDown={(e) => {
            swipeX.current = e.clientX;
            swiped.current = false;
          }}
          onPointerUp={(e) => {
            if (swipeX.current == null) return;
            const dx = e.clientX - swipeX.current;
            swipeX.current = null;
            if (dx <= -48) {
              swiped.current = true;
              go(1);
            } else if (dx >= 48) {
              swiped.current = true;
              go(-1);
            }
          }}
        >
          {current.sprite ? (
            <svg
              key={`sprite-${page}`}
              role="img"
              aria-label={current.line}
              className={`${styles.photo} ${styles.spritePhoto}`}
              viewBox={`${current.sprite.col * current.sprite.cellWidth} ${current.sprite.row * current.sprite.cellHeight} ${current.sprite.cellWidth} ${current.sprite.cellHeight}`}
              preserveAspectRatio="xMidYMid slice"
            >
              <image
                href={currentSrc}
                width={current.sprite.cols * current.sprite.cellWidth}
                height={current.sprite.rows * current.sprite.cellHeight}
              />
            </svg>
          ) : (
            <img
              key={current.src}
              src={currentSrc}
              alt={current.line}
              draggable={false}
              className={styles.photo}
              style={{ objectPosition: current.pos }}
            />
          )}
          <button
            type="button"
            className={`${styles.hot} ${styles.hotBack}`}
            onClick={() => turnFromTap(-1)}
            disabled={atStart}
            aria-label="Previous page"
          >
            <ChevronLeft className={styles.turnIcon} strokeWidth={2.8} />
          </button>
          <button
            type="button"
            className={`${styles.hot} ${styles.hotNext}`}
            onClick={() => turnFromTap(1)}
            disabled={atEnd}
            aria-label="Next page"
          >
            <ChevronRight className={styles.turnIcon} strokeWidth={2.8} />
          </button>
        </div>
        <button
          type="button"
          className={styles.line}
          onClick={() => {
            unlockAudio();
            speak(current.line);
          }}
        >
          {current.line}
        </button>
        <div className={styles.nav}>
          <button
            type="button"
            className={styles.navBtn}
            onClick={() => go(-1)}
            disabled={atStart}
            aria-label="Previous page"
          >
            <ChevronLeft className="size-8" strokeWidth={2.8} />
          </button>
          <p className={styles.pageNum}>
            {page + 1} / {pages.length}
          </p>
          <button
            type="button"
            className={`${styles.navBtn} ${styles.navNext}`}
            onClick={() => go(1)}
            disabled={atEnd}
            aria-label="Next page"
          >
            <ChevronRight className="size-10" strokeWidth={2.8} />
          </button>
        </div>
      </div>
    </div>
  );
}
