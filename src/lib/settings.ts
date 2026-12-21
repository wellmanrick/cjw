export interface Settings {
  muted: boolean;
  /** 'builtin:<name>' or 'photo:<uuid>' */
  characterId: string;
  lastDurationMs: number;
  /** Activity ids shown on the play screen, in order. At most six. */
  pinnedIds: string[];
  /** Last activity opened, used to offer the next game. */
  lastActivityId: string | null;
  /** Shake and blow in Bubbles. Off until a grown-up turns it on. */
  bubbleExtras: boolean;
}

const STORAGE_KEY = "cjw.settings.v1";

export const MAX_PINNED = 6;

export const DEFAULT_PINNED = ["trucks", "match", "find", "peekaboo", "book", "timer"];

export const DEFAULTS: Settings = {
  muted: false,
  characterId: "builtin:trash",
  lastDurationMs: 5 * 60 * 1000,
  pinnedIds: [...DEFAULT_PINNED],
  lastActivityId: null,
  bubbleExtras: false,
};

function cleanPinned(value: unknown): string[] {
  if (!Array.isArray(value)) return [...DEFAULT_PINNED];
  const ids = value.filter((id): id is string => typeof id === "string" && id.length > 0);
  const unique = [...new Set(ids)].slice(0, MAX_PINNED);
  return unique.length > 0 ? unique : [...DEFAULT_PINNED];
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULTS, pinnedIds: [...DEFAULT_PINNED] };
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return {
      ...DEFAULTS,
      ...parsed,
      pinnedIds: cleanPinned(parsed.pinnedIds),
      lastActivityId: typeof parsed.lastActivityId === "string" ? parsed.lastActivityId : null,
      bubbleExtras: parsed.bubbleExtras === true,
    };
  } catch {
    return { ...DEFAULTS, pinnedIds: [...DEFAULT_PINNED] };
  }
}

export function saveSettings(patch: Partial<Settings>): Settings {
  const next = { ...loadSettings(), ...patch };
  next.pinnedIds = cleanPinned(next.pinnedIds);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage full or unavailable — settings just won't persist.
  }
  return next;
}

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  if (minutes && seconds) return `${minutes} min ${seconds} sec`;
  if (minutes) return `${minutes} min`;
  return `${seconds} sec`;
}
