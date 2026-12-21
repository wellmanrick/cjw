import { useEffect } from "react";

/** Ask the phone to stay upright while a game is open. Browsers may ignore this. */
export function usePortraitLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    void orientation.lock?.("portrait").catch(() => {
      // Safari and many desktop browsers do not allow orientation lock.
    });
  }, [active]);
}
